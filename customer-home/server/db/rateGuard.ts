import crypto from "crypto";
import { firestore } from "../_core/firestore.js";
import { captureServerError } from "../_core/monitoring.js";
import { ENV } from "../_core/env.js";

const RATE_GUARD_WINDOW_MS = 10 * 60 * 1000; // 10분

export function hashPhoneNumber(phone: string): string {
  const normalized = phone.replace(/[^0-9]/g, "");
  return crypto.createHash("sha256").update(normalized).digest("hex").slice(0, 32);
}

export interface RateGuardCheckResult {
  allowed: boolean;
  remainingMs?: number;
}

/**
 * 전화번호 기반 10분 내 중복 신규 신청 차단 Firestore 2차 방어
 */
export async function checkPhoneRateGuard(
  phone: string,
  now: number = Date.now(),
  customDb?: any
): Promise<RateGuardCheckResult> {
  if (!phone) return { allowed: true };
  if (ENV.isTestEnv && !customDb && firestore.constructor?.name === "Firestore") return { allowed: true };

  try {
    const db = customDb ?? firestore;
    if (!db) return { allowed: true };

    const phoneHash = hashPhoneNumber(phone);
    const docRef = db.collection("rate_guard").doc(phoneHash);

    const getRes = docRef?.get?.();
    const getPromise = Promise.resolve(getRes).catch(() => null);
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("RATE_GUARD_TIMEOUT")), 1000)
    );
    const snap = (await Promise.race([getPromise, timeoutPromise])) as any;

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

    Promise.resolve(docRef.set?.({
      phoneHash,
      createdAt: new Date(now),
      expiresAt: new Date(now + RATE_GUARD_WINDOW_MS),
    })).catch((e: unknown) => {
      captureServerError(e, { stage: "rateGuard.setDoc" });
    });

    return { allowed: true };
  } catch (e) {
    captureServerError(e, { stage: "rateGuard.check" });
    return { allowed: true };
  }
}

/**
 * 파트너 계좌/서류 등 일반 키 기반 Firestore 레이트가드 (서버리스 유지)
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

    const getPromise = docRef.get();
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("RATE_GUARD_TIMEOUT")), 1000)
    );
    const snap = (await Promise.race([getPromise, timeoutPromise])) as any;

    let timestamps: number[] = [];
    if (snap && snap.exists) {
      const data = snap.data();
      const raw = Array.isArray(data?.timestamps) ? data.timestamps : [];
      timestamps = raw.filter((t: number) => now - t < windowMs);
      if (timestamps.length >= maxAttempts) {
        return { allowed: false, remainingMs: windowMs - (now - timestamps[0]) };
      }
    }

    timestamps.push(now);
    await docRef.set({
      key,
      timestamps,
      updatedAt: new Date(now),
      expiresAt: new Date(now + windowMs),
    });

    return { allowed: true };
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
