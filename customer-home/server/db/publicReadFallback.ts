import { Redis } from "@upstash/redis";
import { ENV } from "../_core/env.js";
import { pullSnapshot } from "./supabaseSnapshots.js";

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

export function _resetPublicReadFallbackForTests(): void {
  redisClient = null;
}

export async function resolvePublicReadFallback<T>(
  key: string,
  memoryStale: Map<string, any>
): Promise<T | null> {
  // 1) Memory stale
  if (memoryStale.has(key)) {
    console.warn("[publicReadCache] stale", key);
    return memoryStale.get(key) as T;
  }

  // 2) Redis stale
  const redis = getRedis();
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
  try {
    const snap = await pullSnapshot<T>(key);
    if (snap !== null && snap !== undefined) {
      memoryStale.set(key, snap);
      console.warn("[publicReadCache] supabase snapshot", key);
      return snap;
    }
  } catch {
    // Supabase snapshot error swallowed
  }

  return null;
}

export async function deletePublicReadFallback(key: string, memoryStale: Map<string, any>): Promise<void> {
  memoryStale.delete(key);
  const redis = getRedis();
  if (redis) {
    try {
      await redis.del(`pub:v1:stale:${key}`);
    } catch {
      // Ignore Redis delete error
    }
  }
}
