import { firestore } from "../_core/firestore.js";
import { CONSULTATIONS } from "./collections.js";
import { DEFAULT_PRICING_RULES } from "../../shared/pricing.js";
import { captureServerError } from "../_core/monitoring.js";

export interface OutdatedCheckResult {
  checkedCount: number;
  outdatedCount: number;
  updatedIds: string[];
}

/**
 * 가격표·전역 규칙 버전이 올라가면,
 * 아직 완료(contracted/completed) 또는 취소(cancelled)되지 않은 리드 중
 * 스냅샷 버전이 이전 버전인 건에 `quoteOutdated: true`를 마킹합니다.
 */
export async function checkOutdatedLeads(branchId?: string): Promise<OutdatedCheckResult> {
  // 1. 현재 전역 가격 규칙 버전 조회
  let currentRulesVersion = 1;
  try {
    const rDoc = await firestore.collection("systemConfigs").doc("pricing_rules").get();
    if (rDoc.exists) {
      currentRulesVersion = (rDoc.data() as any)?.version || 1;
    }
  } catch (e) {
    captureServerError(e, { stage: "quoteOutdated.getRulesVersion" });
  }

  // 2. 현재 제품별 최신 가격표 버전 맵 구성
  const productVersionMap = new Map<string, number>();
  try {
    const pSnap = await firestore.collection("products").get();
    for (const doc of pSnap.docs) {
      const pt = (doc.data() as any)?.priceTable;
      if (pt && pt.version) {
        productVersionMap.set(doc.id, pt.version);
      }
    }
  } catch (e) {
    captureServerError(e, { stage: "quoteOutdated.getProductVersions" });
  }

  // 3. 미완료 리드 조회
  function safeLimit<T extends { limit?: any; get: any }>(q: T, limit = 300): T {
    return (typeof q?.limit === "function" ? q.limit(limit) : q) as T;
  }
  let query: FirebaseFirestore.Query = firestore.collection(CONSULTATIONS);
  if (branchId) {
    query = query.where("branchId", "==", branchId);
  }

  const snap = await safeLimit(query, 300).get();
  const updatedIds: string[] = [];

  for (const doc of snap.docs) {
    const data = doc.data() as any;
    const status = data.status || "new";
    if (status === "contracted" || status === "completed" || status === "cancelled") {
      continue;
    }

    const snapshot = data.quoteSnapshot;
    if (!snapshot) continue;

    let isOutdated = false;
    // 전역 규칙 버전 검사
    if (snapshot.rulesVersion && snapshot.rulesVersion < currentRulesVersion) {
      isOutdated = true;
    }

    // 제품별 가격표 버전 검사
    if (!isOutdated && snapshot.items && Array.isArray(snapshot.items)) {
      for (const item of snapshot.items) {
        const pVer = productVersionMap.get(item.productId);
        if (pVer && snapshot.priceTableVersion && snapshot.priceTableVersion < pVer) {
          isOutdated = true;
          break;
        }
      }
    }

    if (isOutdated && !data.quoteOutdated) {
      await doc.ref.set({ quoteOutdated: true, updatedAt: new Date() }, { merge: true });
      updatedIds.push(doc.id);
    }
  }

  return {
    checkedCount: snap.docs.length,
    outdatedCount: updatedIds.length,
    updatedIds,
  };
}
