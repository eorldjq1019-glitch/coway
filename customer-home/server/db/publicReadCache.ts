import { Redis } from "@upstash/redis";
import { ENV } from "../_core/env.js";
import {
  isFirestoreBreakerOpen,
  tryAcquireBreakerProbe,
  closeFirestoreBreaker,
  tripFirestoreBreaker,
  isFirestoreOutageError,
} from "./firestoreBreaker.js";
import {
  resolvePublicReadFallback,
  deletePublicReadFallback,
  _resetPublicReadFallbackForTests,
} from "./publicReadFallback.js";
import {
  primeLocalAndRedis,
  primePublicRead,
  registerPrimeMemoryBridge,
  _resetPublicReadPrimeForTests,
  registerActiveLoader,
  pullSnapshotWithTimeout,
  purgeRedisPublicCache,
} from "./publicReadPrime.js";

export { resolvePublicReadFallback, deletePublicReadFallback };

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttlMs: number;
}

const memoryCache = new Map<string, CacheEntry<any>>();
const memoryStale = new Map<string, { data: any; timestamp: number }>();
const inFlight = new Map<string, Promise<any>>();
let redisClient: Redis | null = null;

registerPrimeMemoryBridge({
  setCache: (key, data, ttlMs) => memoryCache.set(key, { data, timestamp: Date.now(), ttlMs }),
  setStale: (key, data) => memoryStale.set(key, { data, timestamp: Date.now() }),
});

function getRedis(): Redis | null {
  const url = ENV?.upstashRedisRestUrl;
  const token = ENV?.upstashRedisRestToken;
  if (!url || !token) return null;
  if (!redisClient) redisClient = new Redis({ url, token });
  return redisClient;
}

export function _resetMemoryPublicReadCache(): void {
  memoryCache.clear();
  memoryStale.clear();
  inFlight.clear();
  redisClient = null;
  _resetPublicReadFallbackForTests();
  _resetPublicReadPrimeForTests();
  registerPrimeMemoryBridge({
    setCache: (key, data, ttlMs) => memoryCache.set(key, { data, timestamp: Date.now(), ttlMs }),
    setStale: (key, data) => memoryStale.set(key, { data, timestamp: Date.now() }),
  });
}

export async function deletePublicReadStale(key: string): Promise<void> {
  await deletePublicReadFallback(key, memoryStale);
}

export async function cachedPublicRead<T>(
  key: string,
  loader: () => Promise<T>,
  opts?: { memoryMs?: number; redisSec?: number }
): Promise<T> {
  registerActiveLoader(key, loader);
  const memoryMs = opts?.memoryMs ?? 60_000;

  // 1. In-memory check
  const mem = memoryCache.get(key);
  if (mem && Date.now() - mem.timestamp < mem.ttlMs) {
    return mem.data as T;
  }

  // 2. Redis check
  const redis = getRedis();
  if (redis) {
    try {
      const raw = await redis.get<string | T>(`pub:v1:${key}`);
      if (raw !== null && raw !== undefined) {
        const parsed: T = typeof raw === "string" ? JSON.parse(raw) : raw;
        const now = Date.now();
        memoryCache.set(key, { data: parsed, timestamp: now, ttlMs: memoryMs });
        memoryStale.set(key, { data: parsed, timestamp: now });
        return parsed;
      }
    } catch {
      // non-blocking
    }
  }

  // 3. Supabase snapshot (12h) check with 3s timeout
  try {
    const snap = await pullSnapshotWithTimeout<T>(key, 12 * 60 * 60 * 1000, 3000);
    if (snap !== null && snap !== undefined) {
      await primeLocalAndRedis(key, snap, { memoryMs });
      return snap;
    }
  } catch {
    // non-blocking
  }

  // 4. In-flight deduping loader
  let promise = inFlight.get(key);
  if (!promise) {
    promise = (async () => {
      try {
        const breakerOpen = await isFirestoreBreakerOpen();
        let probeAcquired = false;
        if (breakerOpen) {
          probeAcquired = await tryAcquireBreakerProbe();
          if (!probeAcquired) {
            const fallback = await resolvePublicReadFallback<T>(key, memoryStale);
            if (fallback !== null && fallback !== undefined) return fallback;
            throw new Error("FIRESTORE_BREAKER_OPEN");
          }
        }

        try {
          const fresh = await loader();
          if (breakerOpen && probeAcquired) await closeFirestoreBreaker();
          await primePublicRead(key, fresh, { memoryMs });
          return fresh;
        } catch (loaderErr) {
          if (isFirestoreOutageError(loaderErr)) {
            const msg = loaderErr instanceof Error ? loaderErr.message : String(loaderErr);
            await tripFirestoreBreaker(msg);
          }
          const fallback = await resolvePublicReadFallback<T>(key, memoryStale);
          if (fallback !== null && fallback !== undefined) return fallback;
          throw loaderErr;
        }
      } finally {
        inFlight.delete(key);
      }
    })();
    inFlight.set(key, promise);
  }

  return promise;
}

export async function invalidatePublicRead(prefix: string): Promise<void> {
  try {
    const { refreshPublicPrefix } = await import("./publicRefresh.js");
    const res = await refreshPublicPrefix(prefix);
    if (res && res.ok) return;
  } catch {
    // fallback to deletion
  }

  for (const k of Array.from(memoryCache.keys())) {
    if (k.startsWith(prefix)) memoryCache.delete(k);
  }

  const redis = getRedis();
  if (redis) {
    await purgeRedisPublicCache(prefix, redis);
  }
}
