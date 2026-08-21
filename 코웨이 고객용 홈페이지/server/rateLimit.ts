/**
 * In-memory token bucket rate limiter with automatic expired entry sweeping.
 * Note: In multi-instance / autoscaled deployments, replace or back this Map with a shared Redis store.
 */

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

export function assertRateLimit(
  key: string,
  optionsOrNow?: number | RateLimitOptions,
  legacyNow?: number
) {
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

  sweepExpiredEntries(now);

  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  if (current.count >= maxRequests) {
    throw new Error("요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.");
  }
  current.count += 1;
}

export function resetRateLimitForTests() {
  buckets.clear();
}
