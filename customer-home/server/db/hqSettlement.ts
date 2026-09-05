import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";

export interface HqSettlementRow {
  id: string;
  sellerCode: string; // 코웨이 판매인 코드
  orderDate: string;  // YYYY-MM-DD
  modelName?: string;
  status?: string;
  settlementAmount: number;
}

export interface OurReferralRecord {
  id: string;
  sellerCode: string; // 파트너의 cowaySellerCode
  orderDate: string;  // YYYY-MM-DD
  customerName?: string;
  productName?: string;
  estimatedAmount: number;
  referralCode?: string;
}

export interface MatchedPair {
  hq: HqSettlementRow;
  ours: OurReferralRecord;
  diffDays: number;
}

export interface MatchHqSettlementResult {
  matched: MatchedPair[];
  onlyHq: HqSettlementRow[];
  onlyOurs: OurReferralRecord[];
  unmapped: HqSettlementRow[];
}

function parseDays(dStr: string): number {
  const d = new Date(dStr);
  return Math.floor(d.getTime() / (1000 * 60 * 60 * 24));
}

/**
 * HQ 본사 실적표와 우리 추천 실적 매칭
 * 키: 판매인 코드 (cowaySellerCode) 일치 && 접수일 ±3일 이내
 */
export function matchHqSettlement(
  hqRows: HqSettlementRow[],
  ourRows: OurReferralRecord[]
): MatchHqSettlementResult {
  const matched: MatchedPair[] = [];
  const matchedHqIds = new Set<string>();
  const matchedOurIds = new Set<string>();

  const ourBySeller = new Map<string, OurReferralRecord[]>();
  for (const r of ourRows) {
    if (!r.sellerCode) continue;
    const list = ourBySeller.get(r.sellerCode) || [];
    list.push(r);
    ourBySeller.set(r.sellerCode, list);
  }

  for (const hq of hqRows) {
    if (!hq.sellerCode) continue;
    const candidates = ourBySeller.get(hq.sellerCode) || [];
    const hqDay = parseDays(hq.orderDate);

    let bestOur: OurReferralRecord | null = null;
    let minDiff = Infinity;

    for (const our of candidates) {
      if (matchedOurIds.has(our.id)) continue;
      const ourDay = parseDays(our.orderDate);
      const diff = Math.abs(hqDay - ourDay);
      if (diff <= 3 && diff < minDiff) {
        minDiff = diff;
        bestOur = our;
      }
    }

    if (bestOur) {
      matched.push({ hq, ours: bestOur, diffDays: minDiff });
      matchedHqIds.add(hq.id);
      matchedOurIds.add(bestOur.id);
    }
  }

  const onlyHq = hqRows.filter((h) => !matchedHqIds.has(h.id));
  const onlyOurs = ourRows.filter((o) => !matchedOurIds.has(o.id));
  const unmapped = onlyHq.filter((h) => !ourBySeller.has(h.sellerCode));

  return { matched, onlyHq, onlyOurs, unmapped };
}

export async function saveHqSettlementRows(yearMonth: string, rows: HqSettlementRow[]): Promise<void> {
  const batch = firestore.batch();
  const col = firestore.collection(`hqSettlementRows/${yearMonth}/rows`);
  for (const r of rows) {
    const docRef = col.doc(r.id);
    batch.set(docRef, { ...r, yearMonth, updatedAt: Timestamp.fromDate(new Date()) });
  }
  await batch.commit();
}

export async function listHqSettlementRows(yearMonth: string): Promise<HqSettlementRow[]> {
  try {
    const snap = await firestore.collection(`hqSettlementRows/${yearMonth}/rows`).get();
    return snap.docs.map((d) => d.data() as HqSettlementRow);
  } catch {
    return [];
  }
}
