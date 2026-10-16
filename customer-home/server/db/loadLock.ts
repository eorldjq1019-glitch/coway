import { Redis } from "@upstash/redis";
import { ENV } from "../_core/env.js";
import { REDIS_COMMON_OPTS } from "./publicReadCache.js";

let redisClient: Redis | null = null;

function getRedis(): Redis | null {
  const url = ENV?.upstashRedisRestUrl;
  const token = ENV?.upstashRedisRestToken;
  if (!url || !token) return null;
  if (!redisClient) redisClient = new Redis({ url, token, ...REDIS_COMMON_OPTS });
  return redisClient;
}

export function _resetLoadLockForTests(): void {
  redisClient = null;
}

export interface LoadLockOptions {
  pollIntervalMs?: number;
  maxWaitMs?: number;
  shouldCache?: () => boolean;
}

export async function withLoadLock<T>(
  key: string,
  loader: () => Promise<T>,
  fallback: () => Promise<T | null>,
  opts?: LoadLockOptions
): Promise<T> {
  const redis = getRedis();
  if (!redis) {
    return await loader();
  }

  const lockKey = `pub:v1:loadlock:${key}`;
  const dataKey = `pub:v1:${key}`;
  const token = `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  let lockAcquired = false;
  try {
    const res = await redis.set(lockKey, token, { nx: true, px: 15000 });
    lockAcquired = res === "OK";
  } catch {
    return await loader();
  }

  if (lockAcquired) {
    try {
      const result = await loader();
      if (!opts?.shouldCache || opts.shouldCache()) {
        try {
          const cur = await redis.get(dataKey);
          if (cur === null || cur === undefined) {
            await redis.set(dataKey, JSON.stringify(result), { ex: 21600 });
          }
        } catch {
          // ignore set error
        }
      }
      return result;
    } finally {
      try {
        const curToken = await redis.get<string>(lockKey);
        if (curToken === token) {
          await redis.del(lockKey);
        }
      } catch {
        // 실패 무시
      }
    }
  }

  const maxWaitMs = opts?.maxWaitMs ?? 3000;
  const intervalMs = opts?.pollIntervalMs ?? 300;
  const maxAttempts = Math.ceil(maxWaitMs / intervalMs) + 2;
  const deadline = Date.now() + maxWaitMs;

  let attempts = 0;
  while (Date.now() < deadline && attempts < maxAttempts) {
    attempts++;
    const remaining = deadline - Date.now();
    await new Promise((resolve) => setTimeout(resolve, Math.min(intervalMs, Math.max(1, remaining))));
    if (Date.now() >= deadline && attempts >= maxAttempts) break;
    try {
      const raw = await redis.get<string | T>(dataKey);
      if (raw !== null && raw !== undefined) {
        let parsed: T;
        try {
          parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
        } catch {
          parsed = raw as unknown as T;
        }
        return parsed;
      }
    } catch {
      break;
    }
  }

  const fb = await fallback();
  if (fb !== null && fb !== undefined) {
    return fb;
  }

  return await loader();
}

export async function checkSupabaseSnapshot<T>(key: string): Promise<{
  fresh?: T;
  stale?: T;
  skipSupabase: boolean;
}> {
  try {
    const { isSupabaseConfigured } = await import("../_core/supabase.js");
    if (!isSupabaseConfigured()) return { skipSupabase: true };
    const { ENV: envMod } = await import("../_core/env.js");
    const supabaseUrl = envMod?.supabaseUrl;
    const serviceRoleKey = envMod?.supabaseServiceRoleKey;
    if (!supabaseUrl || !serviceRoleKey) return { skipSupabase: true };

    const controller = new AbortController();
    let timer: NodeJS.Timeout | undefined;
    const timeoutPromise = new Promise<{ timeout: true }>((resolve) => {
      timer = setTimeout(() => {
        controller.abort();
        resolve({ timeout: true });
      }, 3000);
    });
    try {
      const baseUrl = `${supabaseUrl.replace(/\/+$/, "")}/rest/v1/public_snapshots`;
      const url = `${baseUrl}?key=eq.${encodeURIComponent(key)}&select=payload,updated_at`;
      const fetchPromise = fetch(url, {
        method: "GET",
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
          "Content-Type": "application/json",
        },
        signal: controller.signal,
      });

      const raceRes = await Promise.race([fetchPromise, timeoutPromise]);
      if ("timeout" in raceRes) return { skipSupabase: true };
      const res = raceRes;

      if (!res.ok) return { skipSupabase: true };
      const rows = (await res.json()) as Array<{ payload: T; updated_at?: string }>;
      if (!Array.isArray(rows) || rows.length === 0 || rows[0]?.payload === undefined) {
        return { skipSupabase: true };
      }
      const row = rows[0];
      const { snapshotAgeOk } = await import("./supabaseSnapshots.js");
      const isProductDetail = key.startsWith("product:");
      if (!isProductDetail && row.updated_at && snapshotAgeOk(key, row.updated_at, 12 * 60 * 60 * 1000)) {
        return { fresh: row.payload, skipSupabase: false };
      }
      if (snapshotAgeOk(key, row.updated_at) || (!row.updated_at && !isProductDetail)) {
        return { stale: row.payload, skipSupabase: true };
      }
      return { skipSupabase: true };
    } finally {
      if (timer) clearTimeout(timer);
    }
  } catch {
    return { skipSupabase: true };
  }
}

