import { Redis } from "@upstash/redis";
import { ENV } from "../_core/env.js";

const REDIS_SET_KEY = "pub:v1:hidden:reviews";
const SNAPSHOT_KEY = "reviews:hidden";
const MEMORY_TTL_MS = 10 * 60 * 1000; // 10 minutes
const SNAPSHOT_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

let redisClient: Redis | null = null;
let supabaseMemoryIds: Set<string> | null = null;
let supabaseMemoryTimestamp = 0;
let serverMemoryIds = new Set<string>();
let serverMemoryTimestamp = 0;
const SERVER_MEMORY_TTL_MS = 60 * 1000; // 60 seconds

function getRedis(): Redis | null {
  if (!ENV?.upstashRedisRestUrl || !ENV?.upstashRedisRestToken) return null;
  return (redisClient ??= new Redis({ url: ENV.upstashRedisRestUrl, token: ENV.upstashRedisRestToken }));
}

export function _resetHiddenReviewsForTests(): void {
  redisClient = null;
  supabaseMemoryIds = null;
  supabaseMemoryTimestamp = 0;
  serverMemoryIds = new Set();
  serverMemoryTimestamp = 0;
}

async function getSupabaseHiddenIds(fresh = false): Promise<Set<string> | null> {
  const now = Date.now();
  if (!fresh && supabaseMemoryIds !== null && now - supabaseMemoryTimestamp <= MEMORY_TTL_MS) {
    return new Set(supabaseMemoryIds);
  }
  let timer: NodeJS.Timeout | undefined;
  const timeoutPromise = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), 3000);
  });
  try {
    const { pullSnapshot } = await import("./supabaseSnapshots.js");
    const snap = await Promise.race([
      pullSnapshot<string[]>(SNAPSHOT_KEY, { maxAgeMs: SNAPSHOT_MAX_AGE_MS }),
      timeoutPromise,
    ]);
    if (Array.isArray(snap)) {
      const ids = snap.filter((x): x is string => typeof x === "string");
      supabaseMemoryIds = new Set(ids);
      supabaseMemoryTimestamp = now;
      return new Set(ids);
    }
  } catch {
    // Supabase pull failed
  } finally {
    if (timer) clearTimeout(timer);
  }
  return fresh ? null : (supabaseMemoryIds ? new Set(supabaseMemoryIds) : new Set<string>());
}

async function reportError(err: unknown, id: string): Promise<void> {
  try {
    const { captureServerError } = await import("../_core/monitoring.js");
    await captureServerError(err, { stage: "hiddenReviews", id });
  } catch (_e) {
    void _e;
  }
}

async function pushSnapshotWithTimeout(members: string[], opts?: { throwOnError?: boolean }): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("PUSH_SNAPSHOT_TIMEOUT")), 3000);
  });
  try {
    const { pushSnapshot } = await import("./supabaseSnapshots.js");
    await Promise.race([pushSnapshot(SNAPSHOT_KEY, members, opts), timeout]);
    return true;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function hideReviewEverywhere(id: string): Promise<{ redis: boolean; supabase: boolean }> {
  const redis = getRedis();
  if (!redis) {
    if (ENV?.isProduction || !ENV?.isTestEnv) throw new Error("REDIS_NOT_CONFIGURED");
    return { redis: true, supabase: true };
  }
  try {
    await redis.sadd(REDIS_SET_KEY, id);
  } catch (err) {
    await reportError(err, id);
    throw err;
  }

  const supaSet = (await getSupabaseHiddenIds()) ?? new Set<string>();
  supaSet.add(id);
  const members = Array.from(supaSet);

  let supabaseOk = false;
  try {
    await pushSnapshotWithTimeout(members);
    supabaseMemoryIds = new Set(members);
    supabaseMemoryTimestamp = Date.now();
    serverMemoryIds.add(id);
    serverMemoryTimestamp = Date.now();
    supabaseOk = true;
  } catch (err) {
    await reportError(err, id);
  }

  return { redis: true, supabase: supabaseOk };
}

export async function unhideReview(id: string): Promise<{ redis: boolean; supabase: boolean }> {
  const redis = getRedis();
  if (!redis) {
    if (ENV?.isProduction || !ENV?.isTestEnv) throw new Error("REDIS_NOT_CONFIGURED");
    return { redis: true, supabase: true };
  }
  try {
    await redis.srem(REDIS_SET_KEY, id);
  } catch (err) {
    await reportError(err, id);
    throw err;
  }

  const supaSet = (await getSupabaseHiddenIds()) ?? new Set<string>();
  supaSet.delete(id);
  const members = Array.from(supaSet);

  try {
    await pushSnapshotWithTimeout(members, { throwOnError: true });
    supabaseMemoryIds = new Set(members);
    supabaseMemoryTimestamp = Date.now();
    serverMemoryIds.delete(id);
    serverMemoryTimestamp = Date.now();
  } catch (err) {
    await reportError(err, id);
    throw err;
  }

  return { redis: true, supabase: true };
}

export async function getHiddenReviewIds(): Promise<Set<string>> {
  const now = Date.now();
  const redis = getRedis();
  let redisSuccess = false;
  let redisError: unknown = null;
  const result = new Set<string>();

  if (redis) {
    try {
      const raw = await redis.smembers<string[]>(REDIS_SET_KEY);
      if (Array.isArray(raw)) {
        for (const id of raw) {
          if (typeof id === "string") result.add(id);
        }
      }
      redisSuccess = true;
    } catch (err) {
      redisError = err;
      redisSuccess = false;
    }
  }

  if (redisSuccess) {
    const supa = (await getSupabaseHiddenIds()) ?? new Set<string>();
    supa.forEach((id) => result.add(id));
    serverMemoryIds = new Set(result);
    serverMemoryTimestamp = now;
    return result;
  }

  const supaFresh = await getSupabaseHiddenIds(true);
  const validMem =
    now - serverMemoryTimestamp <= SERVER_MEMORY_TTL_MS
      ? new Set(serverMemoryIds)
      : new Set<string>();

  if (supaFresh !== null) {
    supaFresh.forEach((id) => result.add(id));
    validMem.forEach((id) => result.add(id));
    serverMemoryIds = new Set(result);
    serverMemoryTimestamp = now;
    return result;
  }

  try {
    const { captureServerError } = await import("../_core/monitoring.js");
    void captureServerError(redisError || new Error("REDIS_AND_SUPABASE_FAILED"), {
      stage: "hiddenReviews.getHiddenReviewIds",
    });
  } catch {
    // non-blocking
  }

  return validMem;
}
