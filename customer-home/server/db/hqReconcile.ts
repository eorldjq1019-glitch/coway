import { z } from "zod";
import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { createAuditLog } from "../db.js";
import { listReferralCodes } from "./partnerReferrals.js";
import { fromFirestoreDoc } from "./partnerTypes.js";
import { decryptLeadField } from "./leadCrypto.js";
import { ymdKst } from "../../shared/kst.js";
import {
  saveHqSettlementRows,
  matchHqSettlement,
  type HqSettlementRow,
  type OurReferralRecord,
  type MatchHqSettlementResult,
} from "./hqSettlement.js";
import type { ReferralUsage } from "./partnerLifecyclePure.js";

export const matchHqRowSchema = z.object({
  id: z.string().trim().min(1),
  sellerCode: z.string().trim().min(1),
  orderDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  modelName: z.string().optional(),
  status: z.string().optional(),
  settlementAmount: z.number(),
});

export const matchHqInputSchema = z
  .object({
    yearMonth: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
    rows: z.array(matchHqRowSchema).min(1).max(500),
  })
  .superRefine((data, ctx) => {
    const ids = new Set<string>();
    for (let i = 0; i < data.rows.length; i++) {
      const r = data.rows[i];
      if (ids.has(r.id)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `중복된 id: ${r.id}`, path: ["rows", i, "id"] });
      }
      ids.add(r.id);
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(r.orderDate);
      if (!m) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "유효하지 않은 날짜 형식", path: ["rows", i, "orderDate"] });
        continue;
      }
      const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
      const chk = new Date(Date.UTC(y, mo - 1, d));
      if (chk.getUTCFullYear() !== y || chk.getUTCMonth() !== mo - 1 || chk.getUTCDate() !== d) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "존재하지 않는 달력 날짜", path: ["rows", i, "orderDate"] });
      }
      if (r.orderDate.slice(0, 7) !== data.yearMonth) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "orderDate와 yearMonth 불일치", path: ["rows", i, "orderDate"] });
      }
    }
  });

export const confirmHqInputSchema = z.object({
  yearMonth: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  idempotencyKey: z.string().trim().min(1).max(128),
  acknowledgeMismatch: z.boolean().optional(),
});

export function getReconcileKstBoundaries(yearMonth: string) {
  const y = Number(yearMonth.slice(0, 4));
  const m = Number(yearMonth.slice(5, 7));
  const targetStart = new Date(Date.UTC(y, m - 1, 1) - 9 * 3600000);
  const targetEnd = new Date(Date.UTC(y, m, 1) - 9 * 3600000);
  const candidateStart = new Date(Date.UTC(y, m - 1, 1 - 3) - 9 * 3600000);
  const candidateEnd = new Date(Date.UTC(y, m, 1 + 3) - 9 * 3600000);
  return { candidateStart, candidateEnd, targetStart, targetEnd };
}

export async function listReferralUsagesInRange(start: Date, end: Date): Promise<ReferralUsage[]> {
  const snap = await firestore
    .collection("referralUsages")
    .where("createdAt", ">=", Timestamp.fromDate(start))
    .where("createdAt", "<", Timestamp.fromDate(end))
    .get();
  return snap.docs.map((doc) => {
    const data = fromFirestoreDoc<ReferralUsage>(doc);
    return {
      ...data,
      customerName: decryptLeadField(data.customerName, false),
    };
  });
}

export async function runHqReconciliation(params: {
  yearMonth: string;
  rows: HqSettlementRow[];
  actorId: string;
  actorEmail: string | null;
}): Promise<MatchHqSettlementResult & { unmappedUsages: ReferralUsage[] }> {
  const { yearMonth, rows, actorId, actorEmail } = params;
  const { candidateStart, candidateEnd, targetStart, targetEnd } = getReconcileKstBoundaries(yearMonth);

  await saveHqSettlementRows(yearMonth, rows);

  const [usages, refCodes] = await Promise.all([
    listReferralUsagesInRange(candidateStart, candidateEnd),
    listReferralCodes(),
  ]);

  const codeMap = new Map(refCodes.map((c) => [c.code, c]));
  const ourRows: OurReferralRecord[] = [];
  const unmappedUsages: ReferralUsage[] = [];

  for (const u of usages) {
    const partner = codeMap.get(u.referralCode);
    if (partner?.cowaySellerCode) {
      ourRows.push({
        id: u.id,
        sellerCode: partner.cowaySellerCode,
        orderDate: u.createdAt ? ymdKst(u.createdAt) : "",
        customerName: u.customerName,
        estimatedAmount: u.monthlyTotal,
        referralCode: u.referralCode,
        createdAt: u.createdAt,
      });
    } else {
      unmappedUsages.push(u);
    }
  }

  const matchResult = matchHqSettlement(rows, ourRows);
  const onlyOursTargetMonth = matchResult.onlyOurs.filter((o) => {
    const ts = o.createdAt ? new Date(o.createdAt).getTime() : 0;
    return ts >= targetStart.getTime() && ts < targetEnd.getTime();
  });

  const result = {
    ...matchResult,
    onlyOurs: onlyOursTargetMonth,
    unmapped: matchResult.unmapped,
    unmappedUsages,
  };

  await firestore.collection("hqReconciliations").doc(yearMonth).set({
    yearMonth,
    ranAt: Timestamp.fromDate(new Date()),
    actorId,
    hqRowCount: rows.length,
    matchedCount: result.matched.length,
    onlyHqCount: result.onlyHq.length,
    onlyOursCount: result.onlyOurs.length,
    unmappedCount: result.unmapped.length,
  });

  await createAuditLog({
    action: "settlement.match_hq",
    actorId,
    actorEmail,
    entityType: "settlement",
    entityId: yearMonth,
    afterJson: {
      matchedCount: result.matched.length,
      onlyHqCount: result.onlyHq.length,
      onlyOursCount: result.onlyOurs.length,
      unmappedCount: result.unmapped.length,
    },
  });

  return result;
}

export async function getHqReconciliation(yearMonth: string) {
  const snap = await firestore.collection("hqReconciliations").doc(yearMonth).get();
  return snap.exists ? snap.data() : null;
}
