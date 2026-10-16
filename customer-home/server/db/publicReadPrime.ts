import { Redis } from "@upstash/redis";
import { ENV } from "../_core/env.js";

export interface PrimeDeps {
  memoryCache?: Map<string, { data: any; timestamp: number; ttlMs: number }>;
  memoryStale?: Map<string, { data: any; timestamp: number }>;
  memoryMs?: number;
  redisSec?: number;
  redis?: Redis | null;
  setCache?: (key: string, data: any, ttlMs: number) => void;
  setStale?: (key: string, data: any) => void;
}

export type PrimeMemoryBridge = {
  setCache: (key: string, data: any, ttlMs: number) => void;
  setStale: (key: string, data: any) => void;
};

let activeBridge: PrimeMemoryBridge | null = null;
let redisClient: Redis | null = null;
const activeLoaders = new Map<string, () => Promise<any>>();

export function registerActiveLoader(key: string, loader: () => Promise<any>): void {
  activeLoaders.set(key, loader);
}

export function getActiveLoader(key: string): (() => Promise<any>) | undefined {
  return activeLoaders.get(key);
}

function getRedis(): Redis | null {
  const url = ENV?.upstashRedisRestUrl;
  const token = ENV?.upstashRedisRestToken;
  if (!url || !token) return null;
  if (!redisClient) {
    redisClient = new Redis({ url, token });
  }
  return redisClient;
}

export function registerPrimeMemoryBridge(bridge: PrimeMemoryBridge | null): void {
  activeBridge = bridge;
}

export function _resetPublicReadPrimeForTests(): void {
  redisClient = null;
  activeBridge = null;
  activeLoaders.clear();
}

function getIndexTag(key: string): string {
  const parts = key.split(":");
  return parts[0] || key;
}

export async function primeLocalAndRedis(
  key: string,
  data: any,
  deps?: PrimeDeps
): Promise<void> {
  const ttlMs = deps?.memoryMs ?? 60_000;
  const now = Date.now();

  if (deps?.setCache) {
    deps.setCache(key, data, ttlMs);
  } else if (deps?.memoryCache) {
    deps.memoryCache.set(key, { data, timestamp: now, ttlMs });
  } else if (activeBridge) {
    activeBridge.setCache(key, data, ttlMs);
  }

  if (deps?.setStale) {
    deps.setStale(key, data);
  } else if (deps?.memoryStale) {
    deps.memoryStale.set(key, { data, timestamp: now });
  } else if (activeBridge) {
    activeBridge.setStale(key, data);
  }

  const redis = deps?.redis ?? getRedis();
  if (redis) {
    try {
      const serialized = JSON.stringify(data);
      const redisKey = `pub:v1:${key}`;
      const staleKey = `pub:v1:stale:${key}`;
      const indexKey = `pub:v1:index:${getIndexTag(key)}`;
      const redisSec = deps?.redisSec ?? 21600;
      await Promise.allSettled([
        redis.set(redisKey, serialized, { ex: redisSec }),
        redis.set(staleKey, serialized, { ex: 86400 }),
        redis.sadd(indexKey, key),
      ]);
    } catch {
      // non-blocking
    }
  }
}

export async function primePublicRead(
  key: string,
  data: any,
  deps?: PrimeDeps
): Promise<void> {
  await primeLocalAndRedis(key, data, deps);

  let timer: NodeJS.Timeout | undefined;
  const timeoutPromise = new Promise<void>((_, reject) => {
    timer = setTimeout(() => reject(new Error("PUSH_SNAPSHOT_TIMEOUT")), 3000);
  });

  try {
    const { pushSnapshot } = await import("./supabaseSnapshots.js");
    await Promise.race([pushSnapshot(key, data), timeoutPromise]);
  } catch (err) {
    try {
      const { captureServerError } = await import("../_core/monitoring.js");
      await captureServerError(err, { stage: "primePublicRead.pushSnapshot", key });
    } catch {
      // non-blocking
    }
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function pullSnapshotWithTimeout<T>(
  key: string,
  maxAgeMs: number,
  timeoutMs = 3000
): Promise<T | null> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), timeoutMs);
  });
  try {
    const { pullSnapshot } = await import("./supabaseSnapshots.js");
    const snap = await Promise.race([pullSnapshot<T>(key, { maxAgeMs }), timeout]);
    return snap;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function purgeRedisPublicCache(prefix: string, redis: Redis): Promise<void> {
  try {
    const indexTag = getIndexTag(prefix);
    const indexKey = `pub:v1:index:${indexTag}`;
    const members = await redis.smembers<string[]>(indexKey);
    const keysToDelete: string[] = [];

    try {
      const { PUBLIC_KEYS } = await import("./publicRefresh.js");
      for (const [k, tag] of Object.entries(PUBLIC_KEYS)) {
        if (tag === prefix || k.startsWith(prefix)) {
          keysToDelete.push(`pub:v1:${k}`);
        }
      }
    } catch {
      // non-blocking
    }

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
        // non-blocking
      }
    }
  } catch {
    // non-blocking
  }
}
