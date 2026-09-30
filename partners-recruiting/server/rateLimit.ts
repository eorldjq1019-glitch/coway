import { TRPCError } from "@trpc/server";
import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";

/**
 * Token bucket rate limiter with Upstash Redis support and automatic in-memory fallback.
 * If UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are set, shared Redis rate limiting is used.
 * In production without Redis, startup throws (fail-closed).
 * In development without Redis, falls back to in-memory Map with a console warning.
 */

function isProd(): boolean {
  return process.env.NODE_ENV === "production";
}

const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

if (isProd() && (!redisUrl || !redisToken)) {
  throw new Error(
    "[rateLimit] Production startup failed: UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required. In-memory rate limiting is forbidden in production."
  );
}

if (!isProd() && (!redisUrl || !redisToken)) {
  console.warn("[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.");
}

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const DEFAULT_WINDOW_MS = 15 * 60 * 1000;
const DEFAULT_MAX_REQUESTS = 5;

let lastSweepAt = Date.now();
const SWEEP_INTERVAL_MS = 5 * 60 * 1000;

function sweepExpiredEntries(now: number) {
  if (now - lastSweepAt < SWEEP_INTERVAL_MS && buckets.size < 1000) {
    return;
  }
  lastSweepAt = now;
  buckets.forEach((bucket, key) => {
    if (bucket.resetAt <= now) {
      buckets.delete(key);
    }
  });
}

export type RateLimitOptions = {
  maxRequests?: number;
  windowMs?: number;
  now?: number;
};

let cachedRedisClient: Redis | null = null;

function getRedisClient(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    cachedRedisClient = null;
    return null;
  }
  if (cachedRedisClient) {
    return cachedRedisClient;
  }
  cachedRedisClient = new Redis({ url, token });
  return cachedRedisClient;
}

const redisLimiters = new Map<string, Ratelimit>();

function getRedisLimiter(redis: Redis, maxRequests: number, windowMs: number): Ratelimit {
  const cacheKey = `${maxRequests}:${windowMs}`;
  let limiter = redisLimiters.get(cacheKey);
  if (!limiter) {
    limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(maxRequests, `${windowMs} ms` as `${number} ms`),
      prefix: "partners-recruiting:ratelimit",
    });
    redisLimiters.set(cacheKey, limiter);
  }
  return limiter;
}

export async function assertRateLimit(
  key: string,
  optionsOrNow?: number | RateLimitOptions,
  legacyNow?: number
): Promise<void> {
  let maxRequests = DEFAULT_MAX_REQUESTS;
  let windowMs = DEFAULT_WINDOW_MS;
  let now = Date.now();

  if (typeof optionsOrNow === "number") {
    now = optionsOrNow;
  } else if (optionsOrNow && typeof optionsOrNow === "object") {
    if (optionsOrNow.maxRequests !== undefined) maxRequests = optionsOrNow.maxRequests;
    if (optionsOrNow.windowMs !== undefined) windowMs = optionsOrNow.windowMs;
    if (optionsOrNow.now !== undefined) now = optionsOrNow.now;
  }

  if (legacyNow !== undefined) {
    now = legacyNow;
  }

  const hasCustomNow =
    typeof optionsOrNow === "number" ||
    legacyNow !== undefined ||
    (typeof optionsOrNow === "object" && optionsOrNow?.now !== undefined);
  const redis = hasCustomNow ? null : getRedisClient();

  if (redis) {
    const limiter = getRedisLimiter(redis, maxRequests, windowMs);
    const { success } = await limiter.limit(key);
    if (!success) {
      throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요." });
    }
    return;
  }

  if (isProd()) {
    throw new Error(
      "[rateLimit] In-memory rate limiting is strictly forbidden in production. Upstash Redis must be configured."
    );
  }

  sweepExpiredEntries(now);

  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  if (current.count >= maxRequests) {
    throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요." });
  }
  current.count += 1;
}

export function resetRateLimitForTests() {
  buckets.clear();
  redisLimiters.clear();
  cachedRedisClient = null;
}
