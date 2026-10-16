import { Redis } from "@upstash/redis";
import { ENV } from "../_core/env.js";
import { invalidatePublicRead } from "./publicReadCache.js";
import { setMemoryStaleCatalog, CATALOG_STALE_KEY } from "./catalogCache.js";
import { isFirestoreBreakerOpen } from "./firestoreBreaker.js";
import type { CatalogProductWithVersion } from "./catalogTypes.js";

let redisClient: Redis | null = null;

function getRedis(): Redis | null {
  const url = ENV?.upstashRedisRestUrl;
  const token = ENV?.upstashRedisRestToken;
  if (!url || !token) return null;
  if (!redisClient) redisClient = new Redis({ url, token });
  return redisClient;
}

export function _resetCatalogRefreshForTests(): void {
  redisClient = null;
}

function reportError(err: unknown, ctx: Record<string, unknown>): void {
  try {
    void import("../_core/monitoring.js")
      .then(({ captureServerError }) => { void captureServerError(err, ctx); })
      .catch(() => { /* non-blocking */ });
  } catch {
    // Non-blocking
  }
}

export async function refreshAfterCatalogMutation(): Promise<{ ok: boolean; reason?: string }> {
  if (await isFirestoreBreakerOpen()) {
    return { ok: false, reason: "breaker" };
  }

  // 1) Invalidate general product public read cache
  try {
    await invalidatePublicRead("product");
  } catch (err) {
    reportError(err, { stage: "refreshAfterCatalogMutation.invalidatePublicRead" });
  }

  // 2) Fetch fresh published catalog with 300ms timeout
  let freshList: CatalogProductWithVersion[] | null = null;
  try {
    const catalogMod = await import("./catalog.js");
    let timer: NodeJS.Timeout | undefined;
    const timeoutPromise = new Promise<null>((_, reject) => {
      timer = setTimeout(() => reject(new Error("FIRESTORE_TIMEOUT")), 300);
    });
    try {
      const p = catalogMod.getPublishedProducts();
      p.catch(() => { /* non-blocking */ });
      freshList = await Promise.race([p, timeoutPromise]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  } catch (err: any) {
    reportError(err, { stage: "refreshAfterCatalogMutation.getPublishedProducts" });
    return { ok: false, reason: err instanceof Error ? err.message : String(err) };
  }

  if (!freshList || !Array.isArray(freshList)) {
    return { ok: false, reason: "no_catalog_data" };
  }

  // 3) Save fresh catalog to stale memory, Redis stale, and Supabase snapshot (3s timeout)
  try {
    setMemoryStaleCatalog(freshList);

    const redis = getRedis();
    if (redis) {
      try {
        await redis.set(CATALOG_STALE_KEY, JSON.stringify(freshList), { ex: 86400 });
      } catch {
        // Non-blocking
      }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);

    try {
      const { isSupabaseConfigured, getSupabaseClient } = await import("../_core/supabase.js");
      if (isSupabaseConfigured()) {
        const client = getSupabaseClient();
        const serialized = JSON.stringify(freshList);
        const crypto = await import("node:crypto");
        const hash = crypto.createHash("sha256").update(serialized).digest("hex");
        const now = Date.now();

        const upsertPromise = client.from("public_snapshots").upsert({
          key: "catalog",
          payload: freshList as any,
          payload_hash: hash,
          updated_at: new Date(now).toISOString(),
        });

        const timeoutPromise = new Promise<{ error: Error }>((_, reject) => {
          controller.signal.addEventListener("abort", () => reject(new Error("SUPABASE_SNAPSHOT_TIMEOUT")));
        });

        const res = (await Promise.race([upsertPromise, timeoutPromise])) as any;
        if (res?.error) {
          reportError(res.error, { stage: "refreshAfterCatalogMutation.pushSnapshot" });
          return { ok: false, reason: res.error instanceof Error ? res.error.message : String(res.error) };
        }
      }
    } catch (err: any) {
      reportError(err, { stage: "refreshAfterCatalogMutation.supabaseSnapshot" });
      return { ok: false, reason: err instanceof Error ? err.message : String(err) };
    } finally {
      clearTimeout(timer);
    }
  } catch (err: any) {
    reportError(err, { stage: "refreshAfterCatalogMutation.saveCaches" });
    return { ok: false, reason: err instanceof Error ? err.message : String(err) };
  }

  return { ok: true };
}
