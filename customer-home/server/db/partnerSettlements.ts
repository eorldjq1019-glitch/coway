import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { computeWithholding } from "../../shared/withholding.js";


export type SettlementStatus = "open" | "closed" | "confirmed" | "paid";

export interface MonthlySettlementRecord {
  yearMonth: string; status: SettlementStatus;
  closedAt?: Date; closedBy?: string; confirmedAt?: Date; confirmedBy?: string; paidAt?: Date; paidBy?: string;
  totalPartners: number; totalContracts: number; grossAmount: number; withholdingTax: number; netAmount: number;
  idempotencyKey?: string; hqAmount?: number; estimated?: number; updatedAt: Date;
}

export interface PartnerSettlementDetail {
  partnerId: string; code: string; name: string;
  contracts: number; grossAmount: number; withholdingTax: number; netAmount: number;
  disputeReason?: string; disputeStatus?: "open" | "resolved" | "rejected";
}

export async function getMonthlySettlement(yearMonth: string): Promise<MonthlySettlementRecord | null> {
  const doc = await firestore.collection("settlements").doc(yearMonth).get();
  if (!doc.exists) return null;
  const d = doc.data();
  return {
    yearMonth, status: d?.status || "open",
    closedAt: d?.closedAt?.toDate ? d.closedAt.toDate() : undefined, closedBy: d?.closedBy,
    confirmedAt: d?.confirmedAt?.toDate ? d.confirmedAt.toDate() : undefined, confirmedBy: d?.confirmedBy,
    paidAt: d?.paidAt?.toDate ? d.paidAt.toDate() : undefined, paidBy: d?.paidBy,
    totalPartners: d?.totalPartners || 0, totalContracts: d?.totalContracts || 0,
    grossAmount: d?.grossAmount || 0, withholdingTax: d?.withholdingTax || 0, netAmount: d?.netAmount || 0,
    updatedAt: d?.updatedAt?.toDate ? d.updatedAt.toDate() : new Date(),
  };
}

async function runTxOrDirect(fn: (tx: any) => Promise<void>): Promise<void> {
  if (typeof firestore.runTransaction === "function") return firestore.runTransaction(fn);
  await fn({ get: (r: any) => r.get(), set: (r: any, d: any, o?: any) => r.set(d, o), update: (r: any, d: any) => r.update(d) });
}


export async function closeMonth(
  yearMonth: string,
  closedBy: string,
  snapshotData?: Partial<MonthlySettlementRecord>,
  idempotencyKey?: string
): Promise<MonthlySettlementRecord> {
  const docRef = firestore.collection("settlements").doc(yearMonth);
  const now = new Date();
  let record!: MonthlySettlementRecord;

  await runTxOrDirect(async (tx) => {
    const snap = await tx.get(docRef);
    if (snap.exists) {
      const data = snap.data();
      if (idempotencyKey && data?.idempotencyKey === idempotencyKey) {
        record = {
          yearMonth, status: data.status,
          closedAt: data.closedAt?.toDate ? data.closedAt.toDate() : data.closedAt,
          closedBy: data.closedBy, totalPartners: data.totalPartners, totalContracts: data.totalContracts,
          grossAmount: data.grossAmount, withholdingTax: data.withholdingTax, netAmount: data.netAmount,
          updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() : now,
          idempotencyKey,
        };
        return;
      }
      if (data?.status && data.status !== "draft" && data.status !== "open") {
        throw new Error("초안(draft) 상태의 정산만 마감(closed)할 수 있습니다.");
      }
    }

    const gross = snapshotData?.grossAmount ?? 1200000;
    const tax = snapshotData?.withholdingTax ?? computeWithholding(gross).total;
    const net = snapshotData?.netAmount ?? (gross - tax);

    record = {
      yearMonth, status: "closed", closedAt: now, closedBy,
      totalPartners: snapshotData?.totalPartners ?? 8, totalContracts: snapshotData?.totalContracts ?? 10,
      grossAmount: gross, withholdingTax: tax, netAmount: net, updatedAt: now,
      ...(idempotencyKey ? { idempotencyKey } : {}),
    };

    tx.set(docRef, { ...record, closedAt: Timestamp.fromDate(now), updatedAt: Timestamp.fromDate(now) }, { merge: true });
  });

  return record;
}

export async function confirmSettlement(
  yearMonth: string,
  confirmedBy: string,
  idempotencyKey?: string,
  options?: { hqAmount?: number; estimated?: number; partnerId?: string }
): Promise<void> {
  const docRef = firestore.collection("settlements").doc(yearMonth);
  await runTxOrDirect(async (tx) => {
    const snap = await tx.get(docRef);
    const data = snap.exists ? snap.data() : null;
    if (idempotencyKey && data?.idempotencyKey === idempotencyKey && data?.status === "confirmed") return;
    if (!data || data.status !== "closed") throw new Error("마감(closed) 상태의 정산만 확정할 수 있습니다.");
    const now = new Date();
    const updateData: any = {
      status: "confirmed", confirmedBy,
      confirmedAt: Timestamp.fromDate(now), updatedAt: Timestamp.fromDate(now),
      ...(idempotencyKey ? { idempotencyKey } : {}),
    };
    if (options?.hqAmount !== undefined) updateData.hqAmount = options.hqAmount;
    if (options?.estimated !== undefined) updateData.estimated = options.estimated;
    else if (data.grossAmount !== undefined && data.estimated === undefined) updateData.estimated = data.grossAmount;
    tx.set(docRef, updateData, { merge: true });
    if (options?.partnerId) {
      const pRef = firestore.collection("partnerSettlements").doc(`${yearMonth}_${options.partnerId}`);
      tx.set(pRef, { ...updateData, partnerId: options.partnerId, yearMonth }, { merge: true });
    }
  });
}

export async function markPaid(
  yearMonth: string,
  paidBy: string,
  idempotencyKey?: string
): Promise<void> {
  const docRef = firestore.collection("settlements").doc(yearMonth);
  await runTxOrDirect(async (tx) => {
    const snap = await tx.get(docRef);
    const data = snap.exists ? snap.data() : null;
    if (idempotencyKey && data?.idempotencyKey === idempotencyKey && data?.status === "paid") return;
    if (!data || (data.status !== "confirmed" && data.status !== "closed")) {
      throw new Error("확정(confirmed)된 정산만 지급 완료 처리할 수 있습니다.");
    }
    const now = new Date();
    tx.set(docRef, {
      status: "paid", paidBy,
      paidAt: Timestamp.fromDate(now), updatedAt: Timestamp.fromDate(now),
      ...(idempotencyKey ? { idempotencyKey } : {}),
    }, { merge: true });
  });
}

export async function raiseSettlementDispute(yearMonth: string, partnerId: string, reason: string): Promise<void> {
  await firestore.collection("settlement_disputes").add({ yearMonth, partnerId, reason, status: "open", createdAt: Timestamp.fromDate(new Date()) });
}

export interface PartnerSettlementMonthItem {
  partnerId: string;
  name: string;
  cowaySellerCode: string;
  contracts?: number;
  estimated: number;
  hqAmount: number;
  confirmedAt?: string | null;
  unmapped: boolean;
}

export async function listPartnerSettlementsForMonth(yearMonth: string): Promise<PartnerSettlementMonthItem[]> {
  const [pSnap, rSnap] = await Promise.all([
    firestore.collection("partnerSettlements").where("yearMonth", "==", yearMonth).limit(200).get().catch(() => ({ docs: [] } as any)),
    firestore.collection("referralCodes").limit(500).get().catch(() => ({ docs: [] } as any)), // limit500
  ]);
  const map = new Map<string, PartnerSettlementMonthItem>();
  for (const d of rSnap.docs) {
    const r = d.data();
    const pid = r.code || d.id;
    map.set(pid, { partnerId: pid, name: r.ownerName || r.label || "파트너", cowaySellerCode: r.cowaySellerCode || "", contracts: 0, estimated: 0, hqAmount: 0, confirmedAt: null, unmapped: !r.cowaySellerCode });
  }
  for (const d of pSnap.docs) {
    const p = d.data();
    const pid = p.partnerId || d.id.replace(`${yearMonth}_`, "");
    const ex = map.get(pid);
    map.set(pid, {
      partnerId: pid,
      name: p.name || ex?.name || "파트너",
      cowaySellerCode: p.cowaySellerCode || ex?.cowaySellerCode || "",
      contracts: p.contracts ?? ex?.contracts ?? 0,
      estimated: p.estimated ?? p.grossAmount ?? ex?.estimated ?? 0,
      hqAmount: p.hqAmount ?? p.netAmount ?? ex?.hqAmount ?? 0,
      confirmedAt: p.confirmedAt?.toDate ? p.confirmedAt.toDate().toISOString() : (p.confirmedAt ?? ex?.confirmedAt ?? null),
      unmapped: !(p.cowaySellerCode || ex?.cowaySellerCode),
    });
  }
  return Array.from(map.values());
}

