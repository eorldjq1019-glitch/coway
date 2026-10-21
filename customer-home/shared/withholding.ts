/**
 * [COWAY] 원천징수 계산 정본 (세법 기준)
 *
 * 세법 기준: 소득세법(소액부징수 1,000원 미만)·국고금 관리법(10원 미만 끝수 버림)·지방세법(특별징수 = 소득세의 10%)
 * 1. 사업소득 원천징수: 소득세 3%, 지방소득세 = 소득세의 10%
 * 2. 소액부징수: 소득세가 1,000원 미만이면 소득세 0원, 지방소득세도 0원
 * 3. 10원 미만 끝수 버림:
 *    - 소득세 = floor(gross × 3% / 10) × 10 (1,000원 미만 시 0)
 *    - 지방소득세 = floor(소득세 × 10% / 10) × 10
 *    - total = 소득세 + 지방소득세, net = gross - total
 * 4. gross <= 0 이거나 유효하지 않은 수는 세금 0원 처리
 */

export interface WithholdingResult {
  incomeTax: number;
  localTax: number;
  total: number;
  net: number;
}

export function computeWithholding(grossKrw: number): WithholdingResult {
  if (!Number.isFinite(grossKrw) || grossKrw <= 0) {
    return {
      incomeTax: 0,
      localTax: 0,
      total: 0,
      net: Number.isFinite(grossKrw) ? grossKrw : 0,
    };
  }

  const rawIncomeTax = Math.floor(((grossKrw * 3) / 100) / 10) * 10;
  const incomeTax = rawIncomeTax < 1000 ? 0 : rawIncomeTax;
  const localTax = incomeTax === 0 ? 0 : Math.floor(((incomeTax * 1) / 10) / 10) * 10;
  const total = incomeTax + localTax;
  const net = grossKrw - total;

  return { incomeTax, localTax, total, net };
}
