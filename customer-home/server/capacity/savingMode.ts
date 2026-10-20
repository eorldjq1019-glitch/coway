import { firestore } from "../_core/firestore.js";
import { getTodayReads } from "../_core/readMeter.js";
import { getCapacityLimits } from "./capacityMetrics.js";
import { ymdKst } from "../../shared/kst.js";

export interface SavingModeState {
  on: boolean;
  todayReads: number;
  limit: number;
  date: string;
}

let cachedLimit: { limit: number; cachedAt: number } | null = null;
const LIMIT_CACHE_TTL_MS = 5 * 60_000; // 5분 캐시

let cachedState: { state: SavingModeState; cachedAt: number } | null = null;
const STATE_CACHE_TTL_MS = 30_000; // 30초 캐시

export async function getDailyLimit(nowMs = Date.now()): Promise<number> {
  if (cachedLimit && nowMs - cachedLimit.cachedAt < LIMIT_CACHE_TTL_MS) {
    return cachedLimit.limit;
  }
  try {
    const limitPromise = getCapacityLimits().then((limits) =>
      typeof limits.firestoreDailyReadsLimit === "number"
        ? limits.firestoreDailyReadsLimit
        : 300000
    );
    const timeoutPromise = new Promise<number>((_, reject) =>
      setTimeout(() => reject(new Error("getDailyLimit timeout")), 500)
    );
    const limit = await Promise.race([limitPromise, timeoutPromise]);
    cachedLimit = { limit, cachedAt: nowMs };
    return limit;
  } catch (err) {
    void err;
    return cachedLimit ? cachedLimit.limit : 300000;
  }
}

async function notifySavingModeTriggered(
  date: string,
  todayReads: number,
  limit: number,
  now = new Date()
): Promise<void> {
  const docId = `savingMode_${date}`;
  const message = `오늘 Firestore 읽기 ${todayReads}건으로 기준 ${limit}건을 넘어 절약 모드가 켜졌습니다`;
  try {
    await firestore.collection("operatorNotifications").doc(docId).create({
      recipientId: "president",
      type: "capacity.firestore_reads.saving_mode",
      title: message,
      message,
      entityType: "saving_mode",
      entityId: docId,
      createdAt: now,
    });
  } catch (err) {
    void err;
    // create 충돌 또는 이미 있으면 무시
  }
}

export async function getSavingModeState(
  now: Date | number = new Date(),
  allowFirestoreRead = true
): Promise<SavingModeState> {
  const nowDate = typeof now === "number" ? new Date(now) : now;
  const nowMs = typeof now === "number" ? now : now.getTime();
  const date = ymdKst(nowDate);

  if (
    cachedState &&
    cachedState.state.date === date &&
    nowMs - cachedState.cachedAt < STATE_CACHE_TTL_MS
  ) {
    return cachedState.state;
  }

  const [todayReads, limit] = await Promise.all([
    getTodayReads(nowDate),
    allowFirestoreRead ? getDailyLimit(nowMs) : (cachedLimit?.limit ?? 300000),
  ]);

  const on = todayReads >= limit;

  if (on && allowFirestoreRead) {
    await notifySavingModeTriggered(date, todayReads, limit, nowDate).catch(() => null);
  }

  const state: SavingModeState = {
    on,
    todayReads,
    limit,
    date,
  };

  cachedState = { state, cachedAt: nowMs };
  return state;
}

export function _resetSavingModeForTests(): void {
  cachedLimit = null;
  cachedState = null;
}
