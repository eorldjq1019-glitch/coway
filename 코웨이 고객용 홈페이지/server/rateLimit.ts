type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS = 5;

export function assertRateLimit(key: string, now = Date.now()) {
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return;
  }
  if (current.count >= MAX_REQUESTS) throw new Error("요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.");
  current.count += 1;
}

export function resetRateLimitForTests() {
  buckets.clear();
}
