import { Redis } from "@upstash/redis";
import { ENV } from "../_core/env.js";

const REDIS_BREAKER_KEY = "fs:breaker:open";
const REDIS_PROBE_KEY = "fs:breaker:probe";
const BREAKER_TTL_SEC = 600; // 10 minutes
const PROBE_TTL_SEC = 60; // 60 seconds
const MEMORY_CACHE_TTL_MS = 30_000; // 30 seconds
const RECENT_MEMORY_WINDOW_MS = 600_000; // 10 minutes

let redisClient: Redis | null = null;
let memoryBreakerOpenUntil = 0;
let memoryLastCheckedOpenAt = 0;
let memoryLastProbeGrantedAt = 0;
let memoryLastObservedOpenOrTripAt = 0;

export function isFirestoreQuotaError(e: unknown): boolean {
  if (!e || typeof e !== "object") return false;
  const err = e as { code?: unknown; message?: unknown };
  return err.code === 8 || (typeof err.message === "string" && (err.message.includes("RESOURCE_EXHAUSTED") || err.message.includes("Quota exceeded")));
}

export function isFirestoreIndexError(e: unknown): boolean {
  if (!e || typeof e !== "object") return false;
  const err = e as { code?: unknown; message?: unknown };
  if (err.code !== 9 && err.code !== "9") return false;
  const msg = typeof err.message === "string" ? err.message : "";
  return msg.includes("requires an index") || msg.toLowerCase().includes("index");
}

export function isFirestoreOutageError(e: unknown): boolean {
  if (isFirestoreQuotaError(e)) return true;
  if (!e || typeof e !== "object") return false;
  const err = e as { code?: unknown; message?: unknown };
  return err.code === 14 || err.code === 4 || (typeof err.message === "string" && (err.message.includes("UNAVAILABLE") || err.message.includes("DEADLINE_EXCEEDED")));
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

export function _resetFirestoreBreakerForTests(): void {
  redisClient = null;
  memoryBreakerOpenUntil = 0;
  memoryLastCheckedOpenAt = 0;
  memoryLastProbeGrantedAt = 0;
  memoryLastObservedOpenOrTripAt = 0;
}

export async function tripFirestoreBreaker(reason?: string): Promise<void> {
  const now = Date.now();
  const wasAlreadyOpen = now < memoryBreakerOpenUntil && (now - memoryLastCheckedOpenAt < MEMORY_CACHE_TTL_MS);
  memoryBreakerOpenUntil = now + BREAKER_TTL_SEC * 1000;
  memoryLastCheckedOpenAt = now;
  memoryLastObservedOpenOrTripAt = now;

  if (wasAlreadyOpen) return;

  const redis = getRedis();
  if (!redis) return;

  try {
    const val = typeof reason === "string" && reason ? reason : "outage";
    await redis.set(REDIS_BREAKER_KEY, val, { ex: BREAKER_TTL_SEC });
  } catch {
    // Non-blocking on Redis write failure
  }
}

export async function isFirestoreBreakerOpen(): Promise<boolean> {
  const now = Date.now();
  if (now - memoryLastCheckedOpenAt < MEMORY_CACHE_TTL_MS) {
    return now < memoryBreakerOpenUntil;
  }

  const redis = getRedis();
  if (!redis) {
    return now < memoryBreakerOpenUntil;
  }

  try {
    const raw = await redis.get<string | null>(REDIS_BREAKER_KEY);
    if (raw !== null && raw !== undefined) {
      memoryBreakerOpenUntil = now + BREAKER_TTL_SEC * 1000;
      memoryLastCheckedOpenAt = now;
      memoryLastObservedOpenOrTripAt = now;
      return true;
    }
    memoryBreakerOpenUntil = 0;
    memoryLastCheckedOpenAt = now;
    return false;
  } catch {
    // Redis error: if this process recently (within 10m) tripped or observed open, stay open.
    if (now - memoryLastObservedOpenOrTripAt < RECENT_MEMORY_WINDOW_MS && now < memoryBreakerOpenUntil) {
      return true;
    }
    return false;
  }
}

export async function tryAcquireBreakerProbe(): Promise<boolean> {
  const now = Date.now();
  const redis = getRedis();

  if (!redis) {
    if (now - memoryLastProbeGrantedAt >= PROBE_TTL_SEC * 1000) {
      memoryLastProbeGrantedAt = now;
      return true;
    }
    return false;
  }

  try {
    const res = await redis.set(REDIS_PROBE_KEY, "probe", { nx: true, ex: PROBE_TTL_SEC });
    if (res === "OK" || (res as unknown) === true) {
      memoryLastProbeGrantedAt = now;
      return true;
    }
    return false;
  } catch {
    if (now - memoryLastProbeGrantedAt >= PROBE_TTL_SEC * 1000) {
      memoryLastProbeGrantedAt = now;
      return true;
    }
    return false;
  }
}

export async function closeFirestoreBreaker(): Promise<void> {
  memoryBreakerOpenUntil = 0;
  memoryLastCheckedOpenAt = 0;
  memoryLastProbeGrantedAt = 0;
  memoryLastObservedOpenOrTripAt = 0;

  const redis = getRedis();
  if (!redis) return;

  try {
    await Promise.allSettled([
      redis.del(REDIS_BREAKER_KEY),
      redis.del(REDIS_PROBE_KEY),
    ]);
  } catch {
    // Non-blocking
  }
}
