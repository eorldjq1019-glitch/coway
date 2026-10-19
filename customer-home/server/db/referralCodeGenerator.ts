import { randomInt } from "node:crypto";

/**
 * 헷갈리는 글자(0, O, 1, I, L)를 제외한 영대문자+숫자 집합
 * 정규식: [A-HJ-KM-NP-Z2-9] (총 31자)
 */
export const REFERRAL_RANDOM_CHARS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/**
 * 암호학적 난수(node:crypto randomInt) 기반 추천인 코드 생성
 * 형식: CW + 6자리 (예: CW9X4K2A)
 */
export function generateRandomReferralCode(): string {
  let code = "CW";
  for (let i = 0; i < 6; i++) {
    code += REFERRAL_RANDOM_CHARS[randomInt(0, REFERRAL_RANDOM_CHARS.length)];
  }
  return code;
}

/**
 * 지점 코드 기반 추천인 코드 자동 생성 유틸리티 (구버전 호환)
 */
export function generateReferralCode(branchCode: string, existingCodes: string[]): string {
  const prefix = branchCode.toUpperCase().replace(/[^A-Z0-9]/g, "") || "BRANCH";
  const regex = new RegExp(`^${prefix}_(\\d+)$`);

  let maxSeq = 0;
  for (const code of existingCodes) {
    const match = code.match(regex);
    if (match && match[1]) {
      const parsed = parseInt(match[1], 10);
      if (!Number.isNaN(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  }

  const nextSeq = maxSeq + 1;
  const seqPadded = String(nextSeq).padStart(2, "0");
  return `${prefix}_${seqPadded}`;
}
