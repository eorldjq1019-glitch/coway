// customer-home/server/officialPrice/runCycle.ts
import { Redis } from "@upstash/redis";
import { ENV } from "../_core/env.js";
import { firestore as defaultFirestore } from "../_core/firestore.js";
import { fetchOfficialPackage } from "./fetchOfficial.js";
import { parseOfficial } from "./parseOfficial.js";
import { diffPrices, type OfficialDiffItem } from "./diffPrices.js";
import prdnoMapJson from "../../shared/officialPrdnoMap.json" with { type: "json" };

let globalRedis: Redis | null = null;
function getRedis(): Redis | null {
  const url = ENV?.upstashRedisRestUrl;
  const token = ENV?.upstashRedisRestToken;
  if (!url || !token) return null;
  if (!globalRedis) globalRedis = new Redis({ url, token });
  return globalRedis;
}

export interface RunCycleDependencies {
  redis?: any;
  fetchFn?: typeof fetchOfficialPackage;
  nowFn?: () => number;
  sleepFn?: (ms: number) => Promise<void>;
  firestore?: any;
  map?: Record<string, { prdno: number; models: string[] }>;
  budgetMs?: number;
}

export async function runOfficialPriceCycle(deps?: RunCycleDependencies): Promise<any> {
  let redis: any;
  try {
    redis = deps?.redis ?? getRedis();
    if (!redis) return { error: "REDIS_UNAVAILABLE" };
  } catch (err: any) {
    return { error: err?.message || "REDIS_UNAVAILABLE" };
  }

  const nowFn = deps?.nowFn ?? Date.now;
  const sleepFn = deps?.sleepFn ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  const fetchFn = deps?.fetchFn ?? fetchOfficialPackage;
  const db = deps?.firestore ?? defaultFirestore;
  const map = deps?.map ?? prdnoMapJson;

  const cycleStartTime = nowFn();
  const totalTimeout = deps?.budgetMs ?? 30000;
  const withBudget = <T>(op: () => Promise<T>): Promise<T> => {
    const elapsed = nowFn() - cycleStartTime;
    const timeoutMs = Math.max(1000, totalTimeout - elapsed - 1000);
    let timer: any;
    const timeoutPromise = new Promise<{ __timedOut: true }>((resolve) => {
      timer = setTimeout(() => resolve({ __timedOut: true }), timeoutMs);
    });
    return Promise.race([op(), timeoutPromise])
      .then((res: any) => {
        if (res && typeof res === "object" && res.__timedOut) throw new Error("DEADLINE_EXCEEDED");
        return res as T;
      })
      .finally(() => { if (timer) clearTimeout(timer); });
  };

  const lockToken = crypto.randomUUID();
  let lockAcquired = false;
  try {
    const lockRes = await withBudget(() =>
      redis.set("officialPrice:lock", lockToken, { nx: true, ex: 40 })
    );
    if (!lockRes) return { skipped: "locked" };
    lockAcquired = true;
  } catch (err: any) {
    if (err?.message === "DEADLINE_EXCEEDED") return { partial: true, reason: "deadline" };
    return { error: err?.message || "REDIS_ERROR" };
  }

  let currIndex = 0;
  const accumulatedItems: OfficialDiffItem[] = [];
  const accumulatedErrors: string[] = [];

  try {
    const rawCursor = await withBudget(() => redis.get("officialPrice:cursor"));
    const cursor = Number(rawCursor) || 0;
    currIndex = cursor;
    let cycleId: string;

    if (cursor === 0) {
      const lastCycleAt = await withBudget(() => redis.get("officialPrice:lastCycleAt"));
      if (lastCycleAt) {
        const diffDays = (nowFn() - new Date(String(lastCycleAt)).getTime()) / (1000 * 86400);
        if (diffDays < 6) return { done: true, skipped: "recent" };
      }
      cycleId = new Date(nowFn()).toISOString();
      await withBudget(() => redis.set("officialPrice:cycleId", cycleId));
      await withBudget(() => redis.del("officialPrice:cursor"));
      await withBudget(() => redis.del("officialPrice:partial"));
    } else {
      const existingCycleId = await withBudget(() => redis.get("officialPrice:cycleId"));
      cycleId = existingCycleId ? String(existingCycleId) : new Date(nowFn()).toISOString();
    }

    const partialRaw = await withBudget(() => redis.get("officialPrice:partial"));
    const parsedPartial =
      typeof partialRaw === "string" ? JSON.parse(partialRaw) : partialRaw || {};
    if (Array.isArray(parsedPartial.items)) accumulatedItems.push(...parsedPartial.items);
    if (Array.isArray(parsedPartial.fetchErrors)) accumulatedErrors.push(...parsedPartial.fetchErrors);

    const entries = Object.entries(map)
      .map(([productId, val]) => ({ productId, prdno: val.prdno, models: val.models }))
      .sort((a, b) => a.productId.localeCompare(b.productId));

    let requestsMade = 0;
    const TOTAL_BUDGET_MS = 22000;
    const REQUIRED_PER_REQ_MS = 4000 + 1200 + 3000; // 8200ms

    while (currIndex < entries.length && requestsMade < 15) {
      if (nowFn() - cycleStartTime > TOTAL_BUDGET_MS - REQUIRED_PER_REQ_MS) break;

      const reqCountKey = `officialPrice:reqcount:${cycleId}`;
      const reqCount = Number(await withBudget(() => redis.incr(reqCountKey)));
      if (reqCount === 1) await withBudget(() => redis.expire(reqCountKey, 14 * 86400));
      if (reqCount > 800) {
        accumulatedErrors.push("요청 상한 800회 초과");
        break;
      }

      if (requestsMade > 0) await sleepFn(1200);

      const entry = entries[currIndex];
      requestsMade++;

      const fetchRes = await fetchFn(entry.prdno, { timeoutMs: 4000 });
      if (!fetchRes.ok) {
        accumulatedErrors.push(`[${entry.productId}] fetch 실패: ${fetchRes.error}`);
      } else {
        const parsed = parseOfficial(fetchRes.vipList);
        const prodDoc: any = await withBudget(() => db.collection("products").doc(entry.productId).get());
        if (!prodDoc.exists) {
          accumulatedErrors.push(`[${entry.productId}] 제품 없음`);
        } else {
          const diff = diffPrices({ id: entry.productId, ...prodDoc.data() }, parsed, entry);
          accumulatedItems.push(...diff.items);
          accumulatedErrors.push(...diff.fetchErrors);
        }
      }
      currIndex++;
    }

    if (currIndex >= entries.length) {
      const cycleAt = new Date(nowFn()).toISOString();
      await withBudget(() => db.collection("systemConfigs").doc("official_price_pending").set({
        cycleAt,
        items: accumulatedItems,
        fetchErrors: accumulatedErrors,
      }));
      await withBudget(() => redis.set("officialPrice:lastCycleAt", cycleAt));
      await withBudget(() => redis.del("officialPrice:cursor"));
      await withBudget(() => redis.del("officialPrice:partial"));
      await withBudget(() => redis.del("officialPrice:cycleId"));
      return { done: true, cycleAt, itemsCount: accumulatedItems.length, errorsCount: accumulatedErrors.length };
    } else {
      await withBudget(() => redis.set("officialPrice:cursor", String(currIndex)));
      await withBudget(() => redis.set(
        "officialPrice:partial",
        JSON.stringify({ items: accumulatedItems, fetchErrors: accumulatedErrors })
      ));
      return { done: false, cursor: currIndex, total: entries.length, itemsCount: accumulatedItems.length, requestsMade };
    }
  } catch (err: any) {
    if (err?.message === "DEADLINE_EXCEEDED") {
      try {
        await redis.set("officialPrice:cursor", String(currIndex));
        await redis.set(
          "officialPrice:partial",
          JSON.stringify({ items: accumulatedItems, fetchErrors: accumulatedErrors })
        );
      } catch {
        // 커서 저장 실패 무시
      }
      return { partial: true, reason: "deadline" };
    }
    return { error: err?.message || "RUN_CYCLE_FAILED" };
  } finally {
    if (lockAcquired) {
      try {
        const cur = await redis.get("officialPrice:lock");
        if (cur === lockToken) {
          await redis.del("officialPrice:lock");
        }
      } catch {
        // 잠금 해제 무시
      }
    }
  }
}
