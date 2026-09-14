import crypto from "crypto";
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
  customDb?: any
): Promise<RateGuardCheckResult> {
  if (!phone) return { allowed: true };

  try {
    const db = customDb ?? firestore;
    if (!db) return { allowed: true };

    const phoneHash = hashPhoneNumber(phone);
    const docRef = db.collection("rate_guard").doc(phoneHash);

    return await db.runTransaction(async (tx: any) => {
      const snap = await tx.get(docRef);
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

      tx.set(docRef, {
        phoneHash,
        createdAt: new Date(now),
        expiresAt: new Date(now + RATE_GUARD_WINDOW_MS),
      });
      return { allowed: true };
    });
  } catch (e) {
    captureServerError(e, { stage: "rateGuard.check" });
    return { allowed: true };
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
    captureServerError(e, { stage: "rateGuard.checkKey" });
    return { allowed: true };
  }
}

export const rateGuard = {
  checkPhoneRateGuard,
  checkRateGuardLimit,
  hashPhoneNumber,
};

export default rateGuard;
