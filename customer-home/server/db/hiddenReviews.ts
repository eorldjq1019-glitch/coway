import { Redis } from "@upstash/redis";
import { ENV } from "../_core/env.js";

const REDIS_SET_KEY = "pub:v1:hidden:reviews";
const SNAPSHOT_KEY = "reviews:hidden";
const MEMORY_TTL_MS = 10 * 60 * 1000; // 10 minutes
const SNAPSHOT_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

let redisClient: Redis | null = null;
let supabaseMemoryIds: Set<string> | null = null;
let supabaseMemoryTimestamp = 0;

function getRedis(): Redis | null {
  const url = ENV?.upstashRedisRestUrl;
  const token = ENV?.upstashRedisRestToken;
  if (!url || !token) return null;
  if (!redisClient) {
    redisClient = new Redis({ url, token });
  }
  return redisClient;
}

export function _resetHiddenReviewsForTests(): void {
  redisClient = null;
  supabaseMemoryIds = null;
  supabaseMemoryTimestamp = 0;
}

async function getSupabaseHiddenIds(): Promise<Set<string>> {
  const now = Date.now();
  if (supabaseMemoryIds !== null && now - supabaseMemoryTimestamp <= MEMORY_TTL_MS) {
    return new Set(supabaseMemoryIds);
  }
  try {
    const { pullSnapshot } = await import("./supabaseSnapshots.js");
    const snap = await pullSnapshot<string[]>(SNAPSHOT_KEY, { maxAgeMs: SNAPSHOT_MAX_AGE_MS });
    if (Array.isArray(snap)) {
      const ids = snap.filter((x): x is string => typeof x === "string");
      supabaseMemoryIds = new Set(ids);
      supabaseMemoryTimestamp = now;
      return new Set(supabaseMemoryIds);
    }
  } catch {
    // Supabase pull failed
  }
  return supabaseMemoryIds ? new Set(supabaseMemoryIds) : new Set<string>();
}

async function reportError(err: unknown, id: string): Promise<void> {
  try {
    const { captureServerError } = await import("../_core/monitoring.js");
    await captureServerError(err, { stage: "hiddenReviews", id });
  } catch {
    // non-blocking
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
    if (ENV?.isProduction || !ENV?.isTestEnv) {
      throw new Error("REDIS_NOT_CONFIGURED");
    }
    return { redis: true, supabase: true };
  }
  try {
    await redis.sadd(REDIS_SET_KEY, id);
  } catch (err) {
    await reportError(err, id);
    throw err;
  }

  const supaSet = await getSupabaseHiddenIds();
  supaSet.add(id);
  const members = Array.from(supaSet);

  let supabaseOk = false;
  try {
    await pushSnapshotWithTimeout(members);
    supabaseMemoryIds = new Set(members);
    supabaseMemoryTimestamp = Date.now();
    supabaseOk = true;
  } catch (err) {
    await reportError(err, id);
  }

  return { redis: true, supabase: supabaseOk };
}

export async function unhideReview(id: string): Promise<{ redis: boolean; supabase: boolean }> {
  const redis = getRedis();
  if (!redis) {
    if (ENV?.isProduction || !ENV?.isTestEnv) {
      throw new Error("REDIS_NOT_CONFIGURED");
    }
    return { redis: true, supabase: true };
  }
  try {
    await redis.srem(REDIS_SET_KEY, id);
  } catch (err) {
    await reportError(err, id);
    throw err;
  }

  const supaSet = await getSupabaseHiddenIds();
  supaSet.delete(id);
  const members = Array.from(supaSet);

  try {
    await pushSnapshotWithTimeout(members, { throwOnError: true });
    supabaseMemoryIds = new Set(members);
    supabaseMemoryTimestamp = Date.now();
  } catch (err) {
    await reportError(err, id);
    throw err;
  }

  return { redis: true, supabase: true };
}

export async function getHiddenReviewIds(): Promise<Set<string>> {
  const result = new Set<string>();
  const redis = getRedis();
  if (redis) {
    try {
      const raw = await redis.smembers<string[]>(REDIS_SET_KEY);
      if (Array.isArray(raw)) {
        for (const id of raw) {
          if (typeof id === "string") result.add(id);
        }
      }
    } catch {
      // Redis failed, fall through to Supabase
    }
  }

  const supa = await getSupabaseHiddenIds();
  supa.forEach((id) => {
    result.add(id);
  });

  return result;
}
