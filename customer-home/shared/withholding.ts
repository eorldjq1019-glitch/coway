/**
 * [COWAY] 원천징수 계산 정본 (3.3% = 소득세 3% + 지방소득세 0.3%)
 *
 * 정본 방식: floor(gross * 0.03) + floor(gross * 0.003)
 *   - 파트너 화면(partners-recruiting/shared/referralPayout.ts)과 동일한 기준.
 *   - floor(gross * 0.033) 방식과 gross=999 등 소액에서 1원 차이 발생 → 이 함수가 정본.
 *
 * 사용처: partnerSettlements.ts, plannerMbo.ts, partnerSettlementExport.ts
 */

export function computeWithholding(grossKrw: number): {
  incomeTax: number;
  localTax: number;
  total: number;
} {
  const incomeTax = Math.floor(grossKrw * 0.03);   // 소득세 3%
  const localTax  = Math.floor(grossKrw * 0.003);  // 지방소득세 0.3%
  const total     = incomeTax + localTax;
  return { incomeTax, localTax, total };
}
