import { Redis } from "@upstash/redis";
import { ENV } from "../_core/env.js";
import { invalidatePublicRead, deletePublicReadStale } from "./publicReadCache.js";
import {
  setMemoryStaleCatalog,
  CATALOG_STALE_KEY,
} from "./catalogCache.js";
import type { CatalogProductWithVersion } from "./catalogTypes.js";

let redisClient: Redis | null = null;

function getRedis(): Redis | null {
  const url = ENV?.upstashRedisRestUrl;
  const token = ENV?.upstashRedisRestToken;
  if (!url || !token) return null;
  if (!redisClient) {
    redisClient = new Redis({ url, token });
  }
  return redisClient;
}

export function _resetCatalogRefreshForTests(): void {
  redisClient = null;
}

function reportError(err: unknown, ctx: Record<string, unknown>): void {
  try {
    void import("../_core/monitoring.js")
      .then(({ captureServerError }) => {
        void captureServerError(err, ctx);
      })
      .catch((_e) => { /* non-blocking */ });
  } catch {
    // Non-blocking
  }
}

export async function refreshAfterCatalogMutation(): Promise<void> {
  // 1) Invalidate general product public read cache
  try {
    await invalidatePublicRead("product");
  } catch (err) {
    reportError(err, { stage: "refreshAfterCatalogMutation.invalidatePublicRead" });
  }

  // 2) Fetch fresh published catalog
  let freshList: CatalogProductWithVersion[] | null = null;
  try {
    const catalogMod = await import("./catalog.js");
    let timer: NodeJS.Timeout | undefined;
    const timeoutPromise = new Promise<null>((_, reject) => {
      timer = setTimeout(() => reject(new Error("FIRESTORE_TIMEOUT")), 300);
    });
    try {
      const p = catalogMod.getPublishedProducts();
      p.catch((_e) => { /* non-blocking */ });
      freshList = await Promise.race([p, timeoutPromise]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  } catch (err) {
    reportError(err, { stage: "refreshAfterCatalogMutation.getPublishedProducts" });
  }

  // 3) Delete product detail stale/snapshot caches for known product IDs
  if (freshList && Array.isArray(freshList)) {
    const redis = getRedis();
    const deleteTasks: Promise<any>[] = [];

    for (const p of freshList) {
      if (!p?.id) continue;
      const key = `product:${p.id}`;
      deleteTasks.push(deletePublicReadStale(key));

      if (redis) {
        deleteTasks.push(redis.del(`pub:v1:stale:${key}`));
      }
    }

    const supabaseUrl = ENV?.supabaseUrl?.replace(/\/+$/, "");
    const supabaseKey = ENV?.supabaseServiceRoleKey;
    if (supabaseUrl && supabaseKey) {
      for (const p of freshList) {
        if (!p?.id) continue;
        const delUrl = `${supabaseUrl}/rest/v1/public_snapshots?key=eq.${encodeURIComponent(`product:${p.id}`)}`;
        deleteTasks.push(
          fetch(delUrl, {
            method: "DELETE",
            headers: {
              apikey: supabaseKey,
              Authorization: `Bearer ${supabaseKey}`,
            },
          }).catch((_e) => { /* non-blocking */ })
        );
      }
    }

    try {
      await Promise.allSettled(deleteTasks);
    } catch {
      // Non-blocking
    }
  }

  // 4) Save fresh catalog to stale memory, Redis stale, and Supabase snapshot with 3-second ceiling
  if (freshList && Array.isArray(freshList)) {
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
          }
        }
      } catch (err) {
        reportError(err, { stage: "refreshAfterCatalogMutation.supabaseSnapshot" });
      } finally {
        clearTimeout(timer);
      }
    } catch (err) {
      reportError(err, { stage: "refreshAfterCatalogMutation.saveCaches" });
    }
  }
}
