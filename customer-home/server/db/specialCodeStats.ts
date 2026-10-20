import { firestore } from "../_core/firestore.js";
import { CONSULTATIONS } from "./collections.js";
import { memo } from "./readMemo.js";
import { isWon } from "../../shared/leadOutcome.js";

export interface SpecialCodeStatItem {
  code: string;
  label: string;
  inflowCount: number;
  consultationCount: number;
  contractCount: number;
  consultationRate: number;
  contractRate: number;
}

function getDocsSafe(col: any, from?: Date, limit = 5000) {
  let q = col;
  if (from && typeof q.where === "function") {
    q = q.where("createdAt", ">=", from);
  }
  if (typeof q.limit === "function") {
    q = q.limit(limit);
  }
  return q.get();
}

export async function getSpecialCodeStats(
  fromDate?: Date,
  toDate?: Date
): Promise<SpecialCodeStatItem[]> {
  const fromKey = fromDate ? Math.floor(fromDate.getTime() / 60000) : "default";
  const toKey = toDate ? Math.floor(toDate.getTime() / 60000) : "latest";
  const cacheKey = `specialCodeStats:${fromKey}:${toKey}`;

  return memo(cacheKey, 60000, async () => {
    const effectiveFrom = fromDate ?? new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    // 1. 등록된 특판 코드 목록 조회
    const codesCol = firestore.collection("specialCodes");
    const codesSnap = await (typeof codesCol.limit === "function" ? codesCol.limit(5000) : codesCol).get();
    const codeMap = new Map<string, string>();
    for (const doc of codesSnap.docs) {
      const data = doc.data();
      codeMap.set(doc.id.toUpperCase(), data.label || doc.id);
    }

    // 2. analytics_events 에서 special_enter 집계 (props 및 레거시 properties 지원)
    const inflowMap = new Map<string, number>();
    try {
      const eventsSnap = await getDocsSafe(firestore.collection("analytics_events"), effectiveFrom, 5000);
      for (const doc of eventsSnap.docs) {
        const d = doc.data();
        if (d.name !== "special_enter" && d.eventType !== "special_enter") continue;

        const rawDate = d.timestamp || d.createdAt;
        const evDate = rawDate?.toDate ? rawDate.toDate() : new Date(rawDate);
        if (fromDate && evDate < fromDate) continue;
        if (toDate && evDate > toDate) continue;

        const code = (d.props?.code || d.properties?.code || d.metadata?.code || d.code || "").toUpperCase();
        if (code) {
          inflowMap.set(code, (inflowMap.get(code) || 0) + 1);
          if (!codeMap.has(code)) codeMap.set(code, code);
        }
      }
    } catch {
      // collection missing or query fallback
    }

    // 3. consultationRequests 에서 상담 신청 및 계약 집계 (DEF1: isWon 단일 기준)
    const consultMap = new Map<string, number>();
    const contractMap = new Map<string, number>();

    try {
      const leadsSnap = await getDocsSafe(firestore.collection(CONSULTATIONS), effectiveFrom, 5000);
      for (const doc of leadsSnap.docs) {
        const d = doc.data();

        if (fromDate || toDate) {
          const rawDate = d.createdAt;
          const leadDate = rawDate?.toDate ? rawDate.toDate() : new Date(rawDate);
          if (fromDate && leadDate < fromDate) continue;
          if (toDate && leadDate > toDate) continue;
        }

        const spCode = (d.specialCode || d.quoteSnapshot?.specialCode || "").toUpperCase();
        if (!spCode) continue;

        consultMap.set(spCode, (consultMap.get(spCode) || 0) + 1);
        if (isWon(d)) {
          contractMap.set(spCode, (contractMap.get(spCode) || 0) + 1);
        }
        if (!codeMap.has(spCode)) codeMap.set(spCode, spCode);
      }
    } catch {
      // ignore
    }

    // 4. 결과 종합
    const result: SpecialCodeStatItem[] = [];
    for (const [code, label] of Array.from(codeMap.entries())) {
      const inflowCount = inflowMap.get(code) || 0;
      const consultationCount = consultMap.get(code) || 0;
      const contractCount = contractMap.get(code) || 0;

      const consultationRate = inflowCount > 0 ? Math.round((consultationCount / inflowCount) * 1000) / 10 : 0;
      const contractRate = consultationCount > 0 ? Math.round((contractCount / consultationCount) * 1000) / 10 : 0;

      result.push({
        code,
        label,
        inflowCount,
        consultationCount,
        contractCount,
        consultationRate,
        contractRate,
      });
    }

    return result.sort((a, b) => b.inflowCount - a.inflowCount);
  });
}
