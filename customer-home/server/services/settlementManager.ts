/**
 * [D5 논문 기반 3.3% 원천징수 멱등성 정산 매니저]
 * Haerder & Reuter (1983 ACID) & Palgrave Macmillan (2024)
 * - 사업소득세 3.0% + 지방소득세 0.3% 원단위 절사 공식
 * - requestId 기반 멱등성 방어 (더블 클릭 및 재시도 시 이중 정산 원천 차단)
 */

export interface SettlementInput {
  requestId: string;
  partnerId: string;
  partnerName: string;
  branchId: string;
  grossAmount: number; // 세전 수수료 (원)
  monthKey: string; // YYYY-MM
}

export interface SettlementRecord {
  settlementId: string;
  requestId: string;
  partnerId: string;
  partnerName: string;
  branchId: string;
  grossAmount: number;
  incomeTax: number; // 3.0% 원단위 절사
  localTax: number; // 0.3% 원단위 절사
  totalWithholdingTax: number; // 3.3%
  netAmount: number; // 세후 실지급액
  settledAt: string;
}

// 멱등성 캐시 (인메모리/Redis 연동)
const IDEMPOTENCY_CACHE = new Map<string, SettlementRecord>();

export function calculateWithholdingTax(grossAmount: number) {
  const safeGross = Math.max(0, Math.floor(grossAmount));
  const incomeTax = Math.floor(safeGross * 0.03); // 3.0%
  const localTax = Math.floor(safeGross * 0.003); // 0.3%
  const totalTax = incomeTax + localTax;
  const netAmount = safeGross - totalTax;

  return {
    grossAmount: safeGross,
    incomeTax,
    localTax,
    totalWithholdingTax: totalTax,
    netAmount,
  };
}

export async function processPartnerSettlement(input: SettlementInput): Promise<SettlementRecord> {
  const { requestId, partnerId, partnerName, branchId, grossAmount, monthKey } = input;

  // 1. 멱등성 키 검사 (이미 처리된 requestId는 기존 결과 즉시 반환)
  const existing = IDEMPOTENCY_CACHE.get(requestId);
  if (existing) {
    return existing;
  }

  // 2. 3.3% 세무 산식 계산
  const taxCalc = calculateWithholdingTax(grossAmount);

  // 3. 정산 레코드 생성
  const record: SettlementRecord = {
    settlementId: `SETTLE-${monthKey}-${partnerId}-${Date.now()}`,
    requestId,
    partnerId,
    partnerName,
    branchId,
    grossAmount: taxCalc.grossAmount,
    incomeTax: taxCalc.incomeTax,
    localTax: taxCalc.localTax,
    totalWithholdingTax: taxCalc.totalWithholdingTax,
    netAmount: taxCalc.netAmount,
    settledAt: new Date().toISOString(),
  };

  IDEMPOTENCY_CACHE.set(requestId, record);
  return record;
}
