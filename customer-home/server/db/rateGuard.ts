import crypto from "crypto";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { captureServerError } from "../_core/monitoring.js";
import { normalizePhoneKr } from "../../shared/phoneNormalize.js";

const RATE_GUARD_WINDOW_MS = 10 * 60 * 1000; // 10분

export function hashPhoneNumber(phone: string): string {
  const normalized = normalizePhoneKr(phone);
  return crypto.createHash("sha256").update(normalized).digest("hex").slice(0, 32);
}

export interface RateGuardCheckResult {
  allowed: boolean;
  remainingMs?: number;
}

/**
 * 전화번호 기반 10분 내 중복 신규 신청 차단 Firestore 2차 방어 (트랜잭션 원자적)
 */
export async function checkPhoneRateGuard(
  phone: string,
  now: number = Date.now(),
  customDb?: any,
  tx?: any
): Promise<RateGuardCheckResult> {
  if (!phone) return { allowed: true };

  const phoneHash = hashPhoneNumber(phone);

  try {
    const db = customDb ?? firestore;
    if (!db && !tx) return { allowed: true };

    const docRef = (db ?? firestore).collection("rate_guard").doc(phoneHash);

    const runInTx = async (t: any) => {
      const snap = await t.get(docRef);
      if (snap && snap.exists) {
        const data = snap.data();
        const lastAt =
          data?.createdAt instanceof Date
            ? data.createdAt.getTime()
            : typeof data?.createdAt === "number"
            ? data.createdAt
            : data?.createdAt?.toMillis
            ? data.createdAt.toMillis()
            : 0;

        const diff = now - lastAt;
        if (diff < RATE_GUARD_WINDOW_MS) {
          return { allowed: false, remainingMs: RATE_GUARD_WINDOW_MS - diff };
        }
      }

      t.set(docRef, {
        phoneHash,
        createdAt: new Date(now),
        expiresAt: new Date(now + RATE_GUARD_WINDOW_MS),
      });
      return { allowed: true };
    };

    if (tx) return await runInTx(tx);
    return await db.runTransaction(runInTx);
  } catch (e) {
    if (e instanceof TRPCError) throw e;
    captureServerError(e, { stage: "rateGuard.check" });
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "레이트가드 점검 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.",
      cause: e,
    });
  }
}

/**
 * 파트너 계좌/서류 등 일반 키 기반 Firestore 레이트가드 (트랜잭션 카운터 원자적)
 */
export async function checkRateGuardLimit(
  key: string,
  maxAttempts: number = 5,
  windowMs: number = 3600_000,
  now: number = Date.now(),
  customDb?: any
): Promise<RateGuardCheckResult> {
  if (!key) return { allowed: true };

  try {
    const db = customDb ?? firestore;
    if (!db) return { allowed: true };

    const keyHash = crypto.createHash("sha256").update(key).digest("hex").slice(0, 32);
    const docRef = db.collection("rate_guard").doc(`limit_${keyHash}`);

    return await db.runTransaction(async (tx: any) => {
      const snap = await tx.get(docRef);
      let timestamps: number[] = [];
      let count = 0;
      if (snap && snap.exists) {
        const data = snap.data();
        const raw = Array.isArray(data?.timestamps) ? data.timestamps : [];
        timestamps = raw.filter((t: number) => now - t < windowMs);
        count = timestamps.length;
        if (count >= maxAttempts) {
          return { allowed: false, remainingMs: windowMs - (now - timestamps[0]) };
        }
      }

      timestamps.push(now);
      tx.set(docRef, {
        key,
        count: count + 1,
        timestamps,
        updatedAt: new Date(now),
        expiresAt: new Date(now + windowMs),
      });
      return { allowed: true };
    });
  } catch (e) {
    if (e instanceof TRPCError) throw e;
    captureServerError(e, { stage: "rateGuard.checkKey" });
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "레이트가드 점검 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.",
      cause: e,
    });
  }
}

export const rateGuard = {
  checkPhoneRateGuard,
  checkRateGuardLimit,
  hashPhoneNumber,
};

export default rateGuard;
