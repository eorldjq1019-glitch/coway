import { Redis } from "@upstash/redis";
import { ENV } from "../_core/env.js";
import type { CatalogProductWithVersion } from "./catalogTypes.js";
import { pushSnapshot, pullSnapshot } from "./supabaseSnapshots.js";
import {
  isFirestoreBreakerOpen,
  tryAcquireBreakerProbe,
  closeFirestoreBreaker,
} from "./firestoreBreaker.js";
import { CatalogUnavailableError } from "./catalogErrors.js";

export const CATALOG_CACHE_KEY = "catalog:v1";
export const CATALOG_STALE_KEY = "catalog:v1:stale";
// 10-16 Firestore 한도 사고 — 변경은 무효화로 즉시 반영
const MEMORY_CACHE_TTL_MS = 60_000;
const REDIS_CACHE_TTL_SEC = 21600;
const REDIS_STALE_TTL_SEC = 86400;

let memoryCache: { data: CatalogProductWithVersion[]; timestamp: number } | null = null;
let memoryStaleCache: CatalogProductWithVersion[] | null = null;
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

export function getMemoryCatalogCache(): CatalogProductWithVersion[] | null {
  if (memoryCache && Date.now() - memoryCache.timestamp < MEMORY_CACHE_TTL_MS) return memoryCache.data;
  return null;
}

export function setMemoryCatalogCache(data: CatalogProductWithVersion[]): void {
  memoryCache = { data, timestamp: Date.now() };
  memoryStaleCache = data;
}

let catalogGeneration = 0;
export function getCatalogGeneration(): number { return catalogGeneration; }
export function bumpCatalogGeneration(): number { return ++catalogGeneration; }
export function _resetCatalogGenerationForTests(): void { catalogGeneration = 0; }

export function setMemoryStaleCatalog(data: CatalogProductWithVersion[]): void { memoryStaleCache = data; }
export function getMemoryStaleCatalog(): CatalogProductWithVersion[] | null { return memoryStaleCache; }
export function _resetMemoryCatalogCache(): void { memoryCache = null; memoryStaleCache = null; }
export function _resetMemoryCatalogCacheForTests(): void { _resetMemoryCatalogCache(); _resetCatalogGenerationForTests(); }

export async function getRedisCatalogCache(): Promise<CatalogProductWithVersion[] | null> {
  const redis = getRedis();
  if (!redis) return null;
  try {
    const raw = await redis.get<CatalogProductWithVersion[] | string>(CATALOG_CACHE_KEY);
    if (!raw) return null;
    if (typeof raw === "string") return JSON.parse(raw) as CatalogProductWithVersion[];
    return raw as CatalogProductWithVersion[];
  } catch {
    return null;
  }
}

export async function getRedisStaleCatalog(): Promise<CatalogProductWithVersion[] | null> {
  const redis = getRedis();
  if (!redis) return null;
  try {
    const raw = await redis.get<CatalogProductWithVersion[] | string>(CATALOG_STALE_KEY);
    if (!raw) return null;
    if (typeof raw === "string") return JSON.parse(raw) as CatalogProductWithVersion[];
    return raw as CatalogProductWithVersion[];
  } catch {
    return null;
  }
}

export async function getStaleCatalogProducts(): Promise<CatalogProductWithVersion[] | null> {
  const memStale = getMemoryStaleCatalog();
  if (memStale && memStale.length > 0) return memStale;
  try {
    const redisStale = await getRedisStaleCatalog();
    if (redisStale && Array.isArray(redisStale) && redisStale.length > 0) return redisStale;
  } catch {
    // Redis error swallowed
  }

  // Supabase snapshot fallback
  try {
    const snap = await pullSnapshot<CatalogProductWithVersion[]>("catalog");
    if (snap && Array.isArray(snap) && snap.length > 0) {
      setMemoryStaleCatalog(snap);
      return snap;
    }
  } catch {
    // Supabase snapshot error swallowed
  }

  return null;
}

export async function setRedisCatalogCache(data: CatalogProductWithVersion[]): Promise<void> {
  const redis = getRedis();
  if (!redis) return;
  try {
    const serialized = JSON.stringify(data);
    await Promise.allSettled([
      redis.set(CATALOG_CACHE_KEY, serialized, { ex: REDIS_CACHE_TTL_SEC }),
      redis.set(CATALOG_STALE_KEY, serialized, { ex: REDIS_STALE_TTL_SEC }),
    ]);
  } catch {
    // Non-blocking on Redis error
  }
}

export async function getCachedCatalogProducts(): Promise<CatalogProductWithVersion[] | null> {
  const mem = getMemoryCatalogCache();
  if (mem) return mem;

  const redisData = await getRedisCatalogCache();
  if (redisData && Array.isArray(redisData) && redisData.length > 0) {
    setMemoryCatalogCache(redisData);
    return redisData;
  }

  try {
    const snap = await pullSnapshot<CatalogProductWithVersion[]>("catalog", {
      maxAgeMs: 12 * 60 * 60 * 1000,
    });
    if (snap && Array.isArray(snap) && snap.length > 0) {
      setMemoryCatalogCache(snap);
      await setRedisCatalogCache(snap);
      return snap;
    }
  } catch {
    // Proceed to breaker check on Supabase error/timeout
  }

  // Breaker check when normal cache misses
  const breakerOpen = await isFirestoreBreakerOpen();
  if (breakerOpen) {
    const probeGranted = await tryAcquireBreakerProbe();
    if (!probeGranted) {
      const stale = await getStaleCatalogProducts();
      if (stale && stale.length > 0) return stale;
      throw new CatalogUnavailableError("FIRESTORE_BREAKER_OPEN");
    }
  }

  return null;
}

export async function setCachedCatalogProducts(
  data: CatalogProductWithVersion[],
  opts?: { throwOnError?: boolean }
): Promise<void> {
  await closeFirestoreBreaker();
  setMemoryCatalogCache(data);
  await setRedisCatalogCache(data);
  if (opts?.throwOnError) {
    await pushSnapshot("catalog", data, { throwOnError: true });
  } else {
    void pushSnapshot("catalog", data).catch(() => { /* non-blocking */ });
  }
}

export async function invalidateCatalogCache(): Promise<void> {
  bumpCatalogGeneration();
  memoryCache = null;
  const redis = getRedis();
  if (redis) {
    try {
      await Promise.allSettled([
        redis.del(CATALOG_CACHE_KEY),
        redis.del("pub:v1:catalog"),
      ]);
    } catch {
      /* non-blocking */
    }
  }
  try {
    const { refreshAfterCatalogMutation } = await import("./catalogRefresh.js");
    await refreshAfterCatalogMutation();
  } catch {
    /* non-blocking */
  }
  memoryCache = null;
  if (redis) {
    try {
      await Promise.allSettled([
        redis.del(CATALOG_CACHE_KEY),
        redis.del("pub:v1:catalog"),
      ]);
    } catch {
      /* non-blocking */
    }
  }
}
