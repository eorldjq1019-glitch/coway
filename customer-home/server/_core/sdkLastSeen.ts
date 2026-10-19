import * as db from "../db.js";

export const DEFAULT_LAST_SIGNED_IN_GAP_MS = 10 * 60_000;

/**
 * 순수 함수: 이전 lastSignedIn 시각과 현재 시각의 차이가 minGapMs(기본 10분) 이상이거나
 * 저장값이 없을 때만 true를 반환하여 불필요한 Firestore 쓰기를 차단한다.
 */
export function shouldTouchLastSignedIn(
  stored: Date | string | number | null | undefined,
  now: Date,
  minGapMs: number = DEFAULT_LAST_SIGNED_IN_GAP_MS
): boolean {
  if (!stored) return true;
  const storedMs = stored instanceof Date ? stored.getTime() : new Date(stored).getTime();
  if (Number.isNaN(storedMs)) return true;
  return now.getTime() - storedMs >= minGapMs;
}

/**
 * 인증된 요청 시 lastSignedIn 갱신이 필요할 때만 upsertUser를 호출한다.
 */
export async function touchLastSignedIn(
  user: { openId: string; lastSignedIn?: Date | null },
  now: Date
): Promise<boolean> {
  if (!shouldTouchLastSignedIn(user.lastSignedIn, now)) {
    return false;
  }
  await db.upsertUser({ openId: user.openId, lastSignedIn: now });
  return true;
}
