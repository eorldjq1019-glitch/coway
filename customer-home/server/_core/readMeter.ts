// ponytail: 서버리스 인스턴스가 꺼지면 마지막 60초분 유실 가능
import { Redis } from "@upstash/redis";
import { ENV } from "./env.js";
import { ymdKst } from "../../shared/kst.js";

let redisClient: Redis | null = null;
let pendingReads = 0;
let lastFlushAt = Date.now();
let isFlushing = false;

interface CacheEntry {
  dateKey: string;
  count: number;
  cachedAt: number;
}
let cachedTodayReads: CacheEntry | null = null;

function getRedis(): Redis | null {
  if (redisClient) return redisClient;
  const url = ENV?.upstashRedisRestUrl;
  const token = ENV?.upstashRedisRestToken;
  if (!url || !token) return null;
  redisClient = new Redis({
    url,
    token,
    retry: { retries: 1 },
    signal: () => AbortSignal.timeout(800),
  });
  return redisClient;
}

export function recordReads(n: number): void {
  if (typeof n !== "number" || n <= 0) return;
  pendingReads += n;
}

export function getPendingReads(): number {
  return pendingReads;
}

export async function maybeFlush(now = Date.now()): Promise<void> {
  if (pendingReads <= 0) return;
  const timePassed = now - lastFlushAt;
  if (timePassed < 60_000 && pendingReads < 5000) {
    return;
  }
  const redis = getRedis();
  if (!redis) {
    return;
  }
  if (isFlushing) return;
  isFlushing = true;

  const toFlush = pendingReads;
  pendingReads = 0;

  try {
    const nowDate = typeof now === "number" ? new Date(now) : now;
    const dateKey = ymdKst(nowDate);
    const key = `fsreads:${dateKey}`;

    const res = await redis.incrby(key, toFlush);
    if (res === toFlush) {
      await redis.expire(key, 172800).catch(() => null);
    }
    lastFlushAt = now;
  } catch (err) {
    void err;
    pendingReads += toFlush;
  } finally {
    isFlushing = false;
  }
}

export async function getTodayReads(now: Date | number = new Date()): Promise<number> {
  const nowDate = typeof now === "number" ? new Date(now) : now;
  const dateKey = ymdKst(nowDate);
  const nowMs = Date.now();

  if (
    cachedTodayReads &&
    cachedTodayReads.dateKey === dateKey &&
    nowMs - cachedTodayReads.cachedAt < 30_000
  ) {
    return cachedTodayReads.count;
  }

  const redis = getRedis();
  if (!redis) {
    return cachedTodayReads?.dateKey === dateKey ? cachedTodayReads.count : 0;
  }

  try {
    const raw = await redis.get<number | string>(`fsreads:${dateKey}`);
    const count =
      typeof raw === "number"
        ? raw
        : typeof raw === "string"
        ? parseInt(raw, 10) || 0
        : 0;
    cachedTodayReads = { dateKey, count, cachedAt: nowMs };
    return count;
  } catch (err) {
    void err;
    return cachedTodayReads?.dateKey === dateKey ? cachedTodayReads.count : 0;
  }
}

export function _setRedisClientForTests(client: Redis | null): void {
  redisClient = client;
}

export function _setLastFlushAtForTests(t: number): void {
  lastFlushAt = t;
}

export function _resetReadMeterForTests(initFlushAt = Date.now()): void {
  redisClient = null;
  pendingReads = 0;
  lastFlushAt = initFlushAt;
  isFlushing = false;
  cachedTodayReads = null;
}
