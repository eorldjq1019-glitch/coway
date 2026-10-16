import crypto from "node:crypto";
import { Redis } from "@upstash/redis";
import { ENV, getProcessEnv } from "../_core/env.js";
import { REDIS_COMMON_OPTS } from "../db/publicReadCache.js";
import type { StoreCategoryNode } from "../../shared/storeTypes.js";
import { getCachedCatalogProducts } from "../db/catalogCache.js";
import { pullSnapshot } from "../db/supabaseSnapshots.js";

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

async function getCachedCategoryTree(): Promise<StoreCategoryNode[] | null> {
  const snap = await pullSnapshot<StoreCategoryNode[]>("categories:public", { maxAgeMs: 12 * 60 * 60 * 1000 });
  if (snap && Array.isArray(snap) && snap.length > 0) return snap;
  const redis = getRedis();
  if (redis) {
    try {
      const raw = await redis.get<string | StoreCategoryNode[]>("pub:v1:categories:public");
      if (raw) {
        const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (_err) { /* non-blocking */ }
  }
  return null;
}

export async function collectSiteUrlsFromCache(): Promise<{ url: string; sig: string }[] | null> {
  const products = await getCachedCatalogProducts(), categories = await getCachedCategoryTree();
  if (!products || !categories) return null;

  const staticUrls = [
    { url: `${SITE}/`, sig: "static" },
    { url: `${SITE}/benefits`, sig: "static" },
    { url: `${SITE}/reviews`, sig: "static" },
  ];

  const catUrls: { url: string; sig: string }[] = [];
  for (const root of categories) {
    if (root.visible !== false) {
      catUrls.push({ url: `${SITE}/c/${root.slug}`, sig: crypto.createHash("sha256").update(`${root.slug}:${root.name}`).digest("hex").slice(0, 16) });
      for (const child of root.children || []) {
        if (child.visible !== false) {
          catUrls.push({ url: `${SITE}/c/${child.slug}`, sig: crypto.createHash("sha256").update(`${child.slug}:${child.name}`).digest("hex").slice(0, 16) });
        }
      }
    }
  }

  const prodUrls: { url: string; sig: string }[] = [];
  for (const p of products) {
    if (p.visible !== false && (p as any).visible !== 0) {
      const rawUpdated = (p as any).updatedAt;
      const sig = rawUpdated && !isNaN(new Date(rawUpdated).getTime()) ? new Date(rawUpdated).toISOString() : String(p.version ?? "1");
      prodUrls.push({ url: `${SITE}/product/${p.id}`, sig });
    }
  }
  return [...staticUrls, ...catUrls, ...prodUrls];
}

export interface IndexNowResult {
  at?: string; manual?: boolean; status?: number | string; sent?: number; skipped?: string; ok: boolean;
}

export async function pingIndexNow(opts: { manual: boolean; now?: Date }): Promise<IndexNowResult> {
  const now = opts.now ?? new Date();
  if (getProcessEnv().VERCEL_ENV !== "production") return { ok: false, skipped: "not_production" };

  const redis = getRedis();
  if (!redis) return { ok: false, skipped: "no_redis" };

  const manualKey = `seo:indexnow:manual:${getKstDateString(now)}`;
  if (opts.manual) {
    const count = await redis.incr(manualKey);
    if (count === 1) await redis.expire(manualKey, 2 * 24 * 60 * 60);
    if (count > 3) return { ok: false, skipped: "daily_limit" };
  }

  const siteUrls = await collectSiteUrlsFromCache();
  if (!siteUrls) return { ok: false, skipped: "no_cache" };

  const oldSigs = (await redis.hgetall<Record<string, string>>("seo:indexnow:sig")) || {};
  const oldKeys = Object.keys(oldSigs), currentMap = new Map(siteUrls.map((s) => [s.url, s.sig]));

  let urlList: string[] = [];
  if (oldKeys.length === 0) {
    urlList = siteUrls.map((s) => s.url);
  } else {
    currentMap.forEach((sig, url) => {
      if (!oldSigs[url] || oldSigs[url] !== sig) urlList.push(url);
    });
    for (const oldUrl of oldKeys) {
      if (!currentMap.has(oldUrl)) urlList.push(oldUrl);
    }
  }

  if (urlList.length === 0) {
    const res: IndexNowResult = { at: now.toISOString(), manual: opts.manual, status: 200, sent: 0, ok: true };
    await redis.set("seo:indexnow:last", JSON.stringify(res));
    return res;
  }

  const deletedUrls = oldKeys.filter((u) => !currentMap.has(u));
  const body = { host: new URL(SITE).host, key: INDEXNOW_KEY, keyLocation: `${SITE}/${INDEXNOW_KEY}.txt`, urlList: urlList.slice(0, 10000) };

  try {
    const response = await fetch("https://api.indexnow.org/IndexNow", {
      method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(body), signal: AbortSignal.timeout(5000),
    });
    const isSuccess = response.status === 200 || response.status === 202;
    if (isSuccess) {
      const entries: Record<string, string> = {};
      currentMap.forEach((s, u) => { entries[u] = s; });
      await redis.hset("seo:indexnow:sig", entries);
      if (deletedUrls.length > 0) await redis.hdel("seo:indexnow:sig", ...deletedUrls);
    }
    const res: IndexNowResult = {
      at: now.toISOString(), manual: opts.manual, status: response.status,
      sent: isSuccess ? urlList.length : 0, ok: isSuccess,
    };
    await redis.set("seo:indexnow:last", JSON.stringify(res));
    return res;
  } catch (err: any) {
    const res: IndexNowResult = {
      at: now.toISOString(), manual: opts.manual,
      status: err?.name === "TimeoutError" || err?.name === "AbortError" ? "timeout" : "error",
      sent: 0, ok: false,
    };
    await redis.set("seo:indexnow:last", JSON.stringify(res));
    return res;
  }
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
    } catch (_err) { /* non-blocking */ }
  }
  return { last, manualCount, remainingManual: Math.max(0, 3 - manualCount) };
}
