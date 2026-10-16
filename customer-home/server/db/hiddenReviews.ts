import { Redis } from "@upstash/redis";
import { ENV } from "../_core/env.js";

const REDIS_SET_KEY = "pub:v1:hidden:reviews";
const SNAPSHOT_KEY = "reviews:hidden";
const MEMORY_TTL_MS = 10 * 60 * 1000; // 10 minutes
const SNAPSHOT_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

let redisClient: Redis | null = null;
let memoryHiddenIds: Set<string> | null = null;
let memoryHiddenTimestamp = 0;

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
  memoryHiddenIds = null;
  memoryHiddenTimestamp = 0;
}

async function reportError(err: unknown, id: string): Promise<void> {
  try {
    const { captureServerError } = await import("../_core/monitoring.js");
    await captureServerError(err, { stage: "hiddenReviews", id });
  } catch {
    // non-blocking
  }
}

async function pushSnapshotWithTimeout(members: string[]): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<void>((_, reject) => {
    timer = setTimeout(() => reject(new Error("PUSH_SNAPSHOT_TIMEOUT")), 3000);
  });
  try {
    const { pushSnapshot } = await import("./supabaseSnapshots.js");
    await Promise.race([pushSnapshot(SNAPSHOT_KEY, members), timeout]);
    return true;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function hideReviewEverywhere(id: string): Promise<{ redis: boolean; supabase: boolean }> {
  let redisOk = false;
  let supabaseOk = false;
  const redis = getRedis();

  if (redis) {
    try {
      await redis.sadd(REDIS_SET_KEY, id);
      redisOk = true;
    } catch (err) {
      await reportError(err, id);
    }
  }

  let members: string[] = [];
  if (redis && redisOk) {
    try {
      const sm = await redis.smembers<string[]>(REDIS_SET_KEY);
      if (Array.isArray(sm)) members = sm.map(String);
    } catch (err) {
      await reportError(err, id);
    }
  } else {
    const existing = await getHiddenReviewIds();
    existing.add(id);
    members = Array.from(existing);
  }

  memoryHiddenIds = new Set(members);
  memoryHiddenTimestamp = Date.now();

  try {
    await pushSnapshotWithTimeout(members);
    supabaseOk = true;
  } catch (err) {
    await reportError(err, id);
  }

  return { redis: redisOk, supabase: supabaseOk };
}

export async function unhideReview(id: string): Promise<{ redis: boolean; supabase: boolean }> {
  let redisOk = false;
  let supabaseOk = false;
  const redis = getRedis();

  if (redis) {
    try {
      await redis.srem(REDIS_SET_KEY, id);
      redisOk = true;
    } catch (err) {
      await reportError(err, id);
    }
  }

  let members: string[] = [];
  if (redis && redisOk) {
    try {
      const sm = await redis.smembers<string[]>(REDIS_SET_KEY);
      if (Array.isArray(sm)) members = sm.map(String);
    } catch (err) {
      await reportError(err, id);
    }
  } else {
    const existing = await getHiddenReviewIds();
    existing.delete(id);
    members = Array.from(existing);
  }

  memoryHiddenIds = new Set(members);
  memoryHiddenTimestamp = Date.now();

  try {
    await pushSnapshotWithTimeout(members);
    supabaseOk = true;
  } catch (err) {
    await reportError(err, id);
  }

  return { redis: redisOk, supabase: supabaseOk };
}

export async function getHiddenReviewIds(): Promise<Set<string>> {
  const redis = getRedis();
  if (redis) {
    try {
      const raw = await redis.smembers<string[]>(REDIS_SET_KEY);
      if (Array.isArray(raw)) {
        const set = new Set(raw.map(String));
        memoryHiddenIds = set;
        memoryHiddenTimestamp = Date.now();
        return new Set(set);
      }
    } catch {
      // Redis failed, fall through to memory
    }
  }

  if (memoryHiddenIds !== null && Date.now() - memoryHiddenTimestamp <= MEMORY_TTL_MS) {
    return new Set(memoryHiddenIds);
  }

  try {
    const { pullSnapshot } = await import("./supabaseSnapshots.js");
    const snap = await pullSnapshot<string[]>(SNAPSHOT_KEY, { maxAgeMs: SNAPSHOT_MAX_AGE_MS });
    if (Array.isArray(snap)) {
      const set = new Set(snap.map(String));
      memoryHiddenIds = set;
      memoryHiddenTimestamp = Date.now();
      return new Set(set);
    }
  } catch {
    // Supabase pull failed, return empty set
  }

  return new Set<string>();
}
