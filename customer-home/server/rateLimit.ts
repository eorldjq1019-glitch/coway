import { TRPCError } from "@trpc/server";
import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";
import { captureServerError } from "./_core/monitoring.js";
import { ENV, getProcessEnv, isTest } from "./_core/env.js";

/**
 * Token bucket rate limiter with Upstash Redis support and automatic in-memory fallback.
 * If UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are set, shared Redis rate limiting is used.
 * In development or when Redis is not configured in production, falls back to in-memory Map implementation.
 * In production without Redis, reports RATE_LIMIT_DEGRADED once per instance and warns.
 */

let hasReportedDegraded = false;

function isProd(): boolean {
  return getProcessEnv().NODE_ENV === "production";
}

if (isProd() && (!ENV.upstashRedisRestUrl || !ENV.upstashRedisRestToken)) {
  if (!isTest()) {
    throw new Error(
      "[rateLimit] Production startup failed: UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required. In-memory rate limiting is forbidden in production."
    );
  }
}

if (!isProd() && (!ENV.upstashRedisRestUrl || !ENV.upstashRedisRestToken)) {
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
  redisClient?: Redis | null;
  allowDegradedInMemoryInProd?: boolean;
};

let cachedRedisClient: Redis | null = null;
let cachedUrl: string | null = null;
let cachedToken: string | null = null;

function getRedisClient(): Redis | null {
  const env = getProcessEnv();
  const url = isTest() ? env.UPSTASH_REDIS_REST_URL : (env.UPSTASH_REDIS_REST_URL ?? ENV.upstashRedisRestUrl);
  const token = isTest() ? env.UPSTASH_REDIS_REST_TOKEN : (env.UPSTASH_REDIS_REST_TOKEN ?? ENV.upstashRedisRestToken);
  if (!url || !token) {
    cachedRedisClient = null;
    cachedUrl = null;
    cachedToken = null;
    return null;
  }
  if (cachedRedisClient && cachedUrl === url && cachedToken === token) {
    return cachedRedisClient;
  }
  cachedUrl = url;
  cachedToken = token;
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
      prefix: "customer-home:ratelimit",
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
  let explicitRedis: Redis | null | undefined = undefined;
  let allowDegraded = false;

  if (typeof optionsOrNow === "number") {
    now = optionsOrNow;
  } else if (optionsOrNow && typeof optionsOrNow === "object") {
    if (optionsOrNow.maxRequests !== undefined) maxRequests = optionsOrNow.maxRequests;
    if (optionsOrNow.windowMs !== undefined) windowMs = optionsOrNow.windowMs;
    if (optionsOrNow.now !== undefined) now = optionsOrNow.now;
    if (optionsOrNow.redisClient !== undefined) explicitRedis = optionsOrNow.redisClient;
    if (optionsOrNow.allowDegradedInMemoryInProd) allowDegraded = true;
  }

  if (legacyNow !== undefined) {
    now = legacyNow;
  }

  const redis = explicitRedis !== undefined ? explicitRedis : getRedisClient();
  if (!redis) {
    if (isProd()) {
      if (!allowDegraded && !isTest()) {
        throw new Error(
          "[rateLimit] In-memory rate limiting is strictly forbidden in production. Upstash Redis must be configured."
        );
      }
      if (!hasReportedDegraded) {
        hasReportedDegraded = true;
        captureServerError(new Error("RATE_LIMIT_DEGRADED: UPSTASH not configured"));
      }
    }
  } else {
    const limiter = getRedisLimiter(redis, maxRequests, windowMs);
    const { success } = await limiter.limit(key);
    if (!success) {
      throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요." });
    }
    return;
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
  cachedUrl = null;
  cachedToken = null;
  hasReportedDegraded = false;
}
