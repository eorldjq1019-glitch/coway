/**
 * 지점 코드 기반 추천인 코드 자동 생성 유틸리티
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
