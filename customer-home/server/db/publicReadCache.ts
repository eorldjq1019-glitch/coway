import { Redis } from "@upstash/redis";
import { ENV } from "../_core/env.js";
import { pushSnapshot, pullSnapshot } from "./supabaseSnapshots.js";

/**
 * 📦 Public Read Cache (Memory 60s + Redis 300s + Stale Fallback 24h + Supabase Snapshot)
 * Dual-layer cache with in-flight request deduping and stale fallback on loader errors.
 * 200-Line Single Responsibility Principle Compliant.
 */

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttlMs: number;
}

const memoryCache = new Map<string, CacheEntry<any>>();
const memoryStale = new Map<string, any>();
const inFlight = new Map<string, Promise<any>>();
let redisClient: Redis | null = null;

function getRedis(): Redis | null {
  const url = ENV.upstashRedisRestUrl;
  const token = ENV.upstashRedisRestToken;
  if (!url || !token) return null;
  if (!redisClient) {
    redisClient = new Redis({ url, token });
  }
  return redisClient;
}

export function _resetMemoryPublicReadCache(): void {
  memoryCache.clear();
  memoryStale.clear();
  inFlight.clear();
  redisClient = null;
}

function getIndexTag(key: string): string {
  const parts = key.split(":");
  return parts[0] || key;
}

export async function cachedPublicRead<T>(
  key: string,
  loader: () => Promise<T>,
  opts?: { memoryMs?: number; redisSec?: number }
): Promise<T> {
  const memoryMs = opts?.memoryMs ?? 60_000;
  const redisSec = opts?.redisSec ?? 300;

  // 1. In-memory check
  const mem = memoryCache.get(key);
  if (mem && Date.now() - mem.timestamp < mem.ttlMs) {
    return mem.data as T;
  }

  // 2. Redis check
  const redisKey = `pub:v1:${key}`;
  const redis = getRedis();
  if (redis) {
    try {
      const raw = await redis.get<string | T>(redisKey);
      if (raw !== null && raw !== undefined) {
        const parsed: T = typeof raw === "string" ? JSON.parse(raw) : raw;
        memoryCache.set(key, { data: parsed, timestamp: Date.now(), ttlMs: memoryMs });
        memoryStale.set(key, parsed);
        return parsed;
      }
    } catch {
      // Ignore Redis read error
    }
  }

  // 3. In-flight deduping loader
  let promise = inFlight.get(key);
  if (!promise) {
    promise = (async () => {
      try {
        const fresh = await loader();
        memoryCache.set(key, { data: fresh, timestamp: Date.now(), ttlMs: memoryMs });
        memoryStale.set(key, fresh);
        void pushSnapshot(key, fresh);

        if (redis) {
          try {
            const serialized = JSON.stringify(fresh);
            const staleKey = `pub:v1:stale:${key}`;
            const indexKey = `pub:v1:index:${getIndexTag(key)}`;
            await Promise.allSettled([
              redis.set(redisKey, serialized, { ex: redisSec }),
              redis.set(staleKey, serialized, { ex: 86400 }),
              redis.sadd(indexKey, key),
            ]);
          } catch {
            // Ignore Redis write error
          }
        }
        return fresh;
      } catch (loaderErr) {
        // Loader failed: Check fallback
        // 1) Memory stale
        if (memoryStale.has(key)) {
          console.warn("[publicReadCache] stale", key);
          return memoryStale.get(key) as T;
        }

        // 2) Redis stale
        if (redis) {
          try {
            const staleRaw = await redis.get<string | T>(`pub:v1:stale:${key}`);
            if (staleRaw !== null && staleRaw !== undefined) {
              const staleParsed: T = typeof staleRaw === "string" ? JSON.parse(staleRaw) : staleRaw;
              memoryStale.set(key, staleParsed);
              console.warn("[publicReadCache] stale", key);
              return staleParsed;
            }
          } catch {
            // Ignore Redis stale read error
          }
        }

        // 3) Supabase snapshot fallback
        const snap = await pullSnapshot<T>(key);
        if (snap !== null && snap !== undefined) {
          memoryStale.set(key, snap);
          console.warn("[publicReadCache] supabase snapshot", key);
          return snap;
        }

        throw loaderErr;
      } finally {
        inFlight.delete(key);
      }
    })();

    inFlight.set(key, promise);
  }

  return promise;
}

export async function invalidatePublicRead(prefix: string): Promise<void> {
  for (const k of Array.from(memoryCache.keys())) {
    if (k.startsWith(prefix)) {
      memoryCache.delete(k);
    }
  }

  const redis = getRedis();
  if (!redis) return;

  try {
    const indexTag = getIndexTag(prefix);
    const indexKey = `pub:v1:index:${indexTag}`;
    const members = await redis.smembers<string[]>(indexKey);
    const keysToDelete: string[] = [];

    if (Array.isArray(members)) {
      for (const m of members) {
        if (typeof m === "string" && m.startsWith(prefix)) {
          keysToDelete.push(`pub:v1:${m}`);
        }
      }
    }

    keysToDelete.push(`pub:v1:${prefix}`);

    const uniqueKeys = Array.from(new Set(keysToDelete));
    if (uniqueKeys.length > 0) {
      await Promise.allSettled(uniqueKeys.map((k) => redis.del(k)));
    }
    if (prefix === indexTag) {
      try {
        await redis.del(indexKey);
      } catch {
        // Non-blocking cleanup of index key
      }
    }
  } catch {
    // Non-blocking on Redis error
  }
}
