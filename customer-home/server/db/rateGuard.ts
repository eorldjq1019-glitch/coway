import crypto from "crypto";
import { firestore } from "../_core/firestore.js";
import { isTest } from "../_core/env.js";
import { captureServerError } from "../_core/monitoring.js";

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
 * @param phone 입력 전화번호
 * @param now 현재 시각 (테스트용)
 * @param customDb Firestore 모의 객체 (테스트용)
 */
export async function checkPhoneRateGuard(
  phone: string,
  now: number = Date.now(),
  customDb?: any
): Promise<RateGuardCheckResult> {
  if (!phone) return { allowed: true };

  // 테스트 환경에서 별도 mockDb가 주어지지 않은 경우 네트워크 호출 차단
  if (isTest() && !customDb) {
    return { allowed: true };
  }

  try {
    const db = customDb ?? firestore;
    if (!db) return { allowed: true };

    const phoneHash = hashPhoneNumber(phone);
    const docRef = db.collection("rate_guard").doc(phoneHash);

    // 1초 타임아웃 레이스 (테스트 환경 또는 네트워크 단절 시 통과)
    const getPromise = docRef.get();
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

    // 갱신 또는 신규 등록 (백그라운드 처리 또는 에러 무시)
    docRef.set({
      phoneHash,
      createdAt: new Date(now),
      expiresAt: new Date(now + RATE_GUARD_WINDOW_MS),
    }).catch((e: unknown) => {
      captureServerError(e, { stage: "rateGuard.setDoc" });
    });

    return { allowed: true };
  } catch (e) {
    captureServerError(e, { stage: "rateGuard.check" });
    return { allowed: true };
  }
}

export const rateGuard = {
  checkPhoneRateGuard,
  hashPhoneNumber,
};

export default rateGuard;
