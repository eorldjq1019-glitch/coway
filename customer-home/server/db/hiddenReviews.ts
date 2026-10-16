import { Redis } from "@upstash/redis";
import { ENV } from "../_core/env.js";
import { REDIS_COMMON_OPTS } from "./publicReadCache.js";

const REDIS_SET_KEY = "pub:v1:hidden:reviews";
const SNAPSHOT_KEY = "reviews:hidden";
const MEMORY_TTL_MS = 10 * 60 * 1000, SERVER_MEMORY_TTL_MS = 60 * 1000, SUPABASE_FAILURE_TTL_MS = 30 * 1000;

let redisClient: Redis | null = null;
let supabaseMemoryIds: Set<string> | null = null;
let supabaseMemoryTimestamp = 0, supabaseFailureTimestamp = 0;
let serverMemoryIds = new Set<string>(), serverMemoryTimestamp = 0;

function getRedis(): Redis | null {
  if (!ENV?.upstashRedisRestUrl || !ENV?.upstashRedisRestToken) return null;
  return (redisClient ??= new Redis({ url: ENV.upstashRedisRestUrl, token: ENV.upstashRedisRestToken, ...REDIS_COMMON_OPTS }));
}

export function _resetHiddenReviewsForTests(): void {
  redisClient = null;
  supabaseMemoryIds = null;
  supabaseMemoryTimestamp = supabaseFailureTimestamp = serverMemoryTimestamp = 0;
  serverMemoryIds = new Set();
}

async function getSupabaseHiddenIds(fresh = false): Promise<Set<string> | null> {
  const now = Date.now();
  if (!fresh && supabaseMemoryIds !== null && now - supabaseMemoryTimestamp <= MEMORY_TTL_MS) return new Set(supabaseMemoryIds);
  if (now - supabaseFailureTimestamp < SUPABASE_FAILURE_TTL_MS) {
    return fresh ? null : (supabaseMemoryIds ? new Set(supabaseMemoryIds) : new Set<string>());
  }
  let timer: NodeJS.Timeout | undefined;
  const timeoutPromise = new Promise<null>((r) => { timer = setTimeout(() => r(null), 3000); });
  try {
    const { pullSnapshot } = await import("./supabaseSnapshots.js");
    const snap = await Promise.race([pullSnapshot<string[]>(SNAPSHOT_KEY, { ignoreAge: true }), timeoutPromise]);
    if (Array.isArray(snap)) {
      const ids = snap.filter((x): x is string => typeof x === "string");
      supabaseMemoryIds = new Set(ids);
      supabaseMemoryTimestamp = now;
      supabaseFailureTimestamp = 0;
      return new Set(ids);
    }
    supabaseFailureTimestamp = now;
  } catch {
    supabaseFailureTimestamp = now;
  } finally {
    if (timer) clearTimeout(timer);
  }
  return fresh ? null : (supabaseMemoryIds ? new Set(supabaseMemoryIds) : new Set<string>());
}

async function reportError(err: unknown, id: string): Promise<void> {
  try { (await import("../_core/monitoring.js")).captureServerError(err, { stage: "hiddenReviews", id }); } catch (_e) { void _e; }
}

async function fetchFreshSupabaseHiddenIds(): Promise<string[]> {
  let timer: NodeJS.Timeout | undefined;
  try {
    const { pullSnapshot } = await import("./supabaseSnapshots.js");
    const snap = await Promise.race([
      pullSnapshot<string[]>(SNAPSHOT_KEY, { ignoreAge: true }),
      new Promise<null>((_, reject) => { timer = setTimeout(() => reject(new Error("TIMEOUT")), 1000); }),
    ]);
    if (!Array.isArray(snap)) throw new Error("SUPABASE_SNAPSHOT_FETCH_FAILED");
    return snap.filter((x): x is string => typeof x === "string");
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function pushSnapshotWithTimeout(members: string[], opts?: { throwOnError?: boolean }): Promise<boolean> {
  const { pushSnapshot } = await import("./supabaseSnapshots.js");
  await pushSnapshot(SNAPSHOT_KEY, members, opts);
  return true;
}

export async function hideReviewEverywhere(id: string): Promise<{ redis: boolean; supabase: boolean }> {
  const redis = getRedis();
  if (!redis) {
    if (ENV?.isProduction || !ENV?.isTestEnv) throw new Error("REDIS_NOT_CONFIGURED");
    return { redis: true, supabase: true };
  }
  try {
    await redis.sadd(REDIS_SET_KEY, id);
    serverMemoryIds.add(id);
    serverMemoryTimestamp = Date.now();
  } catch (err) { await reportError(err, id); throw err; }

  let supaIds: string[];
  try { supaIds = await fetchFreshSupabaseHiddenIds(); } catch (err) { await reportError(err, id); return { redis: true, supabase: false }; }

  let supabaseOk = false;
  try {
    const rawMembers = await redis.smembers<string[]>(REDIS_SET_KEY);
    const redisMembers = Array.isArray(rawMembers) ? rawMembers.filter((x): x is string => typeof x === "string") : [];
    const members = Array.from(new Set([...redisMembers, ...supaIds, id]));
    await pushSnapshotWithTimeout(members, { throwOnError: true });
    supabaseMemoryIds = new Set(members);
    supabaseMemoryTimestamp = serverMemoryTimestamp = Date.now();
    supabaseOk = true;
  } catch (err) { await reportError(err, id); }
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
    serverMemoryIds.delete(id);
    serverMemoryTimestamp = Date.now();
  } catch (err) { await reportError(err, id); throw err; }

  let supaIds: string[];
  try { supaIds = await fetchFreshSupabaseHiddenIds(); } catch (err) { await reportError(err, id); return { redis: true, supabase: false }; }

  try {
    const rawMembers = await redis.smembers<string[]>(REDIS_SET_KEY);
    const redisMembers = Array.isArray(rawMembers) ? rawMembers.filter((x): x is string => typeof x === "string") : [];
    const unionSet = new Set([...redisMembers, ...supaIds]);
    unionSet.delete(id);
    const members = Array.from(unionSet);
    await pushSnapshotWithTimeout(members, { throwOnError: true });
    supabaseMemoryIds = new Set(members);
    supabaseMemoryTimestamp = serverMemoryTimestamp = Date.now();
    return { redis: true, supabase: true };
  } catch (err) { await reportError(err, id); throw err; }
}

export async function pushHiddenReviewsSnapshot(): Promise<boolean> {
  const redis = getRedis();
  if (!redis) return false;
  let supaIds: string[];
  try { supaIds = await fetchFreshSupabaseHiddenIds(); } catch (err) { await reportError(err, "refreshAllPublic"); return false; }
  try {
    const raw = await redis.smembers<string[]>(REDIS_SET_KEY);
    const redisMembers = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
    const redisSet = new Set(redisMembers);
    for (const id of supaIds.filter((id) => !redisSet.has(id))) await redis.sadd(REDIS_SET_KEY, id);
    const members = Array.from(new Set([...redisMembers, ...supaIds]));
    await pushSnapshotWithTimeout(members, { throwOnError: true });
    supabaseMemoryIds = new Set(members);
    supabaseMemoryTimestamp = serverMemoryTimestamp = Date.now();
    return true;
  } catch (err) { await reportError(err, "refreshAllPublic"); return false; }
}

export async function getHiddenReviewIds(): Promise<Set<string>> {
  const now = Date.now(), redis = getRedis(), result = new Set<string>();
  let redisSuccess = false, redisError: unknown = null;
  if (redis) {
    try {
      const raw = await redis.smembers<string[]>(REDIS_SET_KEY);
      if (Array.isArray(raw)) raw.forEach((id) => typeof id === "string" && result.add(id));
      redisSuccess = true;
    } catch (err) { redisError = err; }
  }
  if (redisSuccess) {
    const supa = (await getSupabaseHiddenIds()) ?? new Set<string>();
    supa.forEach((id) => result.add(id));
    serverMemoryIds = new Set(result);
    serverMemoryTimestamp = now;
    return result;
  }
  const supaFresh = await getSupabaseHiddenIds(true);
  const validMem = now - serverMemoryTimestamp <= SERVER_MEMORY_TTL_MS ? new Set(serverMemoryIds) : new Set<string>();
  if (supaFresh !== null) {
    supaFresh.forEach((id) => result.add(id));
    validMem.forEach((id) => result.add(id));
    serverMemoryIds = new Set(result);
    serverMemoryTimestamp = now;
    return result;
  }
  try {
    const { captureServerError } = await import("../_core/monitoring.js");
    void captureServerError(redisError || new Error("REDIS_AND_SUPABASE_FAILED"), { stage: "hiddenReviews.getHiddenReviewIds" });
  } catch (_e) {
    void _e;
  }
  return validMem;
}
