import crypto from "node:crypto";
import { Redis } from "@upstash/redis";
import { ENV, getProcessEnv } from "../_core/env.js";
import { REDIS_COMMON_OPTS } from "../db/publicReadCache.js";
import type { StoreCategoryNode } from "../../shared/storeTypes.js";
import { getCachedCatalogProducts } from "../db/catalogCache.js";
import { getCachedCategoryTree } from "../db/storeCategories.js";
import { getPublishedGuides } from "../../shared/guides/index.js";

export const INDEXNOW_KEY = "55b26238a04d6da04a87e65e606f12b8";
export const SITE = "https://coway.cowaygoodlife.kr";

let redisClient: Redis | null = null;
function getRedis(): Redis | null {
  const url = ENV?.upstashRedisRestUrl, token = ENV?.upstashRedisRestToken;
  if (!url || !token) return null;
  if (!redisClient) redisClient = new Redis({ url, token, ...REDIS_COMMON_OPTS });
  return redisClient;
}
export function _resetIndexNowForTests(): void { redisClient = null; }

function getKstDateString(date: Date): string {
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  return `${kst.getUTCFullYear()}${String(kst.getUTCMonth() + 1).padStart(2, "0")}${String(kst.getUTCDate()).padStart(2, "0")}`;
}

export function buildPublicUrlList(products: any[], categoryTree: StoreCategoryNode[]): { url: string; sig: string }[] {
  const isAllowed = (u: string) => !u.includes("/admin") && !u.includes("/consult") && !u.includes("/portal") && !u.includes("/r/") && !u.includes("?");
  const staticEntries = [{ url: `${SITE}/`, sig: "static" }, { url: `${SITE}/benefits`, sig: "static" }, { url: `${SITE}/reviews`, sig: "static" }];
  const publishedGuides = getPublishedGuides();
  if (publishedGuides.length > 0) {
    staticEntries.push({ url: `${SITE}/guide`, sig: "static" });
    for (const g of publishedGuides) {
      staticEntries.push({ url: `${SITE}/guide/${g.slug}`, sig: `${g.slug}+${g.updatedAt}` });
    }
  }

  const catEntries: { url: string; sig: string }[] = [];
  for (const root of categoryTree) {
    if (root.visible === true) {
      catEntries.push({ url: `${SITE}/c/${root.slug}`, sig: crypto.createHash("sha256").update(`${root.slug}:${root.name}`).digest("hex").slice(0, 16) });
      for (const child of root.children || []) {
        if (child.visible === true) {
          catEntries.push({ url: `${SITE}/c/${child.slug}`, sig: crypto.createHash("sha256").update(`${child.slug}:${child.name}`).digest("hex").slice(0, 16) });
        }
      }
    }
  }
  const prodEntries: { url: string; sig: string }[] = [];
  for (const p of products) {
    if (p.visible === true || p.visible === 1) {
      const raw = (p as any).updatedAt;
      const sig = raw && !isNaN(new Date(raw).getTime()) ? new Date(raw).toISOString() : String(p.version ?? "1");
      prodEntries.push({ url: `${SITE}/product/${p.id}`, sig });
    }
  }
  const seen = new Set<string>(), deduped: { url: string; sig: string }[] = [];
  for (const it of [...staticEntries, ...catEntries, ...prodEntries]) {
    if (isAllowed(it.url) && !seen.has(it.url)) { seen.add(it.url); deduped.push(it); }
  }
  return deduped;
}

export async function collectSiteUrlsFromCache(): Promise<{ url: string; sig: string }[] | null> {
  const products = await getCachedCatalogProducts(), categories = await getCachedCategoryTree();
  if (!products || !categories) return null;
  return buildPublicUrlList(products, categories);
}

export interface IndexNowResult {
  at?: string; manual?: boolean; status?: number | string; sent?: number; skipped?: string; ok: boolean;
}

export async function pingIndexNow(opts: { manual: boolean; now?: Date; deadlineAt?: number }): Promise<IndexNowResult> {
  const now = opts.now ?? new Date();
  if (getProcessEnv().VERCEL_ENV !== "production") return { ok: false, skipped: "not_production" };
  if (opts.deadlineAt !== undefined && Date.now() > opts.deadlineAt) return { ok: false, skipped: "deadline", sent: 0 };
  const redis = getRedis();
  if (opts.manual) {
    if (!redis) return { ok: false, skipped: "limit_unavailable" };
    const manualKey = `seo:indexnow:manual:${getKstDateString(now)}`;
    let count: number;
    try {
      count = await redis.incr(manualKey);
      if (count === 1) await redis.expire(manualKey, 2 * 24 * 60 * 60);
    } catch { return { ok: false, skipped: "limit_unavailable" }; }
    if (typeof count !== "number" || isNaN(count)) return { ok: false, skipped: "limit_unavailable" };
    if (count > 3) return { ok: false, skipped: "daily_limit" };
  } else {
    if (!redis) return { ok: false, skipped: "no_redis" };
  }

  try {
    const retryLock = await redis.get("seo:indexnow:retry_after");
    if (retryLock) return { ok: false, skipped: "retry_after" };
  } catch {
    return { ok: false, skipped: "limit_unavailable" };
  }

  const siteUrls = await collectSiteUrlsFromCache();
  if (!siteUrls) return { ok: false, skipped: "no_cache" };

  const oldSigs = (await redis.hgetall<Record<string, string>>("seo:indexnow:sig")) || {};
  const oldKeys = Object.keys(oldSigs), currentMap = new Map(siteUrls.map((s) => [s.url, s.sig]));
  let urlList: string[] = [];
  if (oldKeys.length === 0) {
    urlList = siteUrls.map((s) => s.url);
  } else {
    currentMap.forEach((sig, url) => { if (!oldSigs[url] || oldSigs[url] !== sig) urlList.push(url); });
    for (const oldUrl of oldKeys) { if (!currentMap.has(oldUrl)) urlList.push(oldUrl); }
  }
  urlList = Array.from(new Set(urlList));

  if (urlList.length === 0) {
    const res: IndexNowResult = { at: now.toISOString(), manual: opts.manual, status: 200, sent: 0, ok: true };
    await redis.set("seo:indexnow:last", JSON.stringify(res));
    return res;
  }

  const CHUNK_SIZE = 10_000;
  let totalSent = 0, lastStatus: number | string = 200, allOk = true;

  for (let i = 0; i < urlList.length; i += CHUNK_SIZE) {
    if (opts.deadlineAt !== undefined && Date.now() > opts.deadlineAt) {
      return { at: now.toISOString(), manual: opts.manual, status: lastStatus, sent: totalSent, skipped: "deadline", ok: false };
    }
    const chunk = urlList.slice(i, i + CHUNK_SIZE);
    const body = { host: new URL(SITE).host, key: INDEXNOW_KEY, keyLocation: `${SITE}/${INDEXNOW_KEY}.txt`, urlList: chunk };
    try {
      const response = await fetch("https://api.indexnow.org/indexnow", {
        method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify(body), signal: AbortSignal.timeout(5000),
      });
      lastStatus = response.status;
      if (response.status === 200 || response.status === 202) {
        if (opts.deadlineAt !== undefined && Date.now() > opts.deadlineAt) {
          return { at: now.toISOString(), manual: opts.manual, status: lastStatus, sent: totalSent, skipped: "deadline", ok: false };
        }
        const entries: Record<string, string> = {}, deletedInChunk: string[] = [];
        for (const u of chunk) {
          if (currentMap.has(u)) entries[u] = currentMap.get(u)!;
          else deletedInChunk.push(u);
        }
        if (Object.keys(entries).length > 0) await redis.hset("seo:indexnow:sig", entries);
        if (deletedInChunk.length > 0) await redis.hdel("seo:indexnow:sig", ...deletedInChunk);
        totalSent += chunk.length;
      } else {
        allOk = false;
        if (response.status === 429) {
          let retrySec = 3600;
          const retryHeader = response.headers.get("retry-after");
          if (retryHeader) {
            const parsed = parseInt(String(retryHeader), 10);
            if (!isNaN(parsed) && parsed > 0) retrySec = parsed;
          }
          try {
            await redis.set("seo:indexnow:retry_after", "locked", { ex: retrySec });
          } catch (setErr) {
            void import("../_core/monitoring.js")
              .then(({ captureServerError }) => { void captureServerError(setErr, { stage: "indexNow.retry_after" }); })
              .catch(() => { /* non-blocking */ });
          }
        }
        break;
      }
    } catch (err: any) {
      lastStatus = err?.name === "TimeoutError" || err?.name === "AbortError" ? "timeout" : "error";
      allOk = false;
      break;
    }
  }

  const res: IndexNowResult = { at: now.toISOString(), manual: opts.manual, status: lastStatus, sent: totalSent, ok: allOk };
  await redis.set("seo:indexnow:last", JSON.stringify(res));
  return res;
}

export async function getIndexNowStatus() {
  const redis = getRedis(), kstDate = getKstDateString(new Date()), manualKey = `seo:indexnow:manual:${kstDate}`;
  let last: IndexNowResult | null = null, manualCount = 0;
  if (redis) {
    try {
      const raw = await redis.get<IndexNowResult | string>("seo:indexnow:last");
      if (raw) last = typeof raw === "string" ? JSON.parse(raw) : raw;
      const countRaw = await redis.get<number | string>(manualKey);
      manualCount = Number(countRaw) || 0;
    } catch { /* non-blocking */ }
  }
  return { last, manualCount, remainingManual: Math.max(0, 3 - manualCount) };
}
