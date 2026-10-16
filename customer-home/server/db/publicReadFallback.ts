import { Redis } from "@upstash/redis";
import { ENV } from "../_core/env.js";
import { pullSnapshot } from "./supabaseSnapshots.js";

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

export function _resetPublicReadFallbackForTests(): void {
  redisClient = null;
}

export interface ResolveFallbackOptions<T> {
  skipSupabase?: boolean;
  fallbackData?: T | null;
}

export async function resolvePublicReadFallback<T>(
  key: string,
  memoryStale: Map<string, any>,
  opts?: ResolveFallbackOptions<T>
): Promise<T | null> {
  const now = Date.now();

  // 1) Memory stale - 10분 이내만 유효
  if (memoryStale.has(key)) {
    const entry = memoryStale.get(key);
    let val: T | undefined;
    let isValid = true;
    if (entry && typeof entry === "object" && "timestamp" in entry && "data" in entry) {
      if (now - entry.timestamp <= 10 * 60 * 1000) {
        val = entry.data as T;
      } else {
        isValid = false;
      }
    } else {
      val = entry as T;
    }
    if (isValid && val !== undefined) {
      console.warn("[publicReadCache] stale", key);
      return val;
    }
  }

  // 2) Redis stale
  const redis = getRedis();
  if (redis) {
    try {
      const staleRaw = await redis.get<string | T>(`pub:v1:stale:${key}`);
      if (staleRaw !== null && staleRaw !== undefined) {
        const staleParsed: T = typeof staleRaw === "string" ? JSON.parse(staleRaw) : staleRaw;
        memoryStale.set(key, { data: staleParsed, timestamp: now });
        console.warn("[publicReadCache] stale", key);
        return staleParsed;
      }
    } catch {
      // Ignore Redis stale read error
    }
  }

  // 3) Supabase snapshot fallback
  if (opts?.fallbackData !== undefined && opts?.fallbackData !== null) {
    memoryStale.set(key, { data: opts.fallbackData, timestamp: now });
    console.warn("[publicReadCache] supabase snapshot", key);
    return opts.fallbackData;
  }

  if (!opts?.skipSupabase) {
    try {
      const snap = await pullSnapshot<T>(key);
      if (snap !== null && snap !== undefined) {
        memoryStale.set(key, { data: snap, timestamp: now });
        console.warn("[publicReadCache] supabase snapshot", key);
        return snap;
      }
    } catch {
      // Supabase snapshot error swallowed
    }
  }

  return null;
}

export async function deletePublicReadFallback(key: string, memoryStale: Map<string, any>): Promise<void> {
  memoryStale.delete(key);
  for (const k of Array.from(memoryStale.keys())) {
    if (k.startsWith(`${key}:`)) {
      memoryStale.delete(k);
    }
  }
  const redis = getRedis();
  if (redis) {
    try {
      const keysToDelete = [`pub:v1:stale:${key}`, `pub:v1:stale:${key}:all`];
      try {
        const members = await redis.smembers<string[]>(`pub:v1:index:${key}`);
        if (Array.isArray(members)) {
          for (const m of members) {
            if (typeof m === "string") keysToDelete.push(`pub:v1:stale:${m}`);
          }
        }
      } catch {
        // Ignore index lookup error
      }
      const uniqueKeys = Array.from(new Set(keysToDelete));
      await Promise.allSettled(uniqueKeys.map((k) => redis.del(k)));
    } catch {
      // Ignore Redis delete error
    }
  }
}
