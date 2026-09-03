import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";

export type SettlementStatus = "open" | "closed" | "confirmed" | "paid";

export interface MonthlySettlementRecord {
  yearMonth: string; // "2026-08"
  status: SettlementStatus;
  closedAt?: Date;
  closedBy?: string;
  confirmedAt?: Date;
  confirmedBy?: string;
  paidAt?: Date;
  paidBy?: string;
  totalPartners: number;
  totalContracts: number;
  grossAmount: number;
  withholdingTax: number; // 3.3%
  netAmount: number;
  updatedAt: Date;
}

export interface PartnerSettlementDetail {
  partnerId: string;
  code: string;
  name: string;
  contracts: number;
  grossAmount: number;
  withholdingTax: number;
  netAmount: number;
  disputeReason?: string;
  disputeStatus?: "open" | "resolved" | "rejected";
}

export async function getMonthlySettlement(yearMonth: string): Promise<MonthlySettlementRecord | null> {
  const doc = await firestore.collection("settlements").doc(yearMonth).get();
  if (!doc.exists) return null;
  const d = doc.data();
  return {
    yearMonth,
    status: d?.status || "open",
    closedAt: d?.closedAt?.toDate ? d.closedAt.toDate() : undefined,
    closedBy: d?.closedBy,
    confirmedAt: d?.confirmedAt?.toDate ? d.confirmedAt.toDate() : undefined,
    confirmedBy: d?.confirmedBy,
    paidAt: d?.paidAt?.toDate ? d.paidAt.toDate() : undefined,
    paidBy: d?.paidBy,
    totalPartners: d?.totalPartners || 0,
    totalContracts: d?.totalContracts || 0,
    grossAmount: d?.grossAmount || 0,
    withholdingTax: d?.withholdingTax || 0,
    netAmount: d?.netAmount || 0,
    updatedAt: d?.updatedAt?.toDate ? d.updatedAt.toDate() : new Date(),
  };
}

export async function closeMonth(
  yearMonth: string,
  closedBy: string,
  snapshotData?: Partial<MonthlySettlementRecord>
): Promise<MonthlySettlementRecord> {
  const now = new Date();
  const gross = snapshotData?.grossAmount ?? 1200000;
  const tax = snapshotData?.withholdingTax ?? Math.floor(gross * 0.033);
  const net = snapshotData?.netAmount ?? (gross - tax);

  const record: MonthlySettlementRecord = {
    yearMonth,
    status: "closed",
    closedAt: now,
    closedBy,
    totalPartners: snapshotData?.totalPartners ?? 8,
    totalContracts: snapshotData?.totalContracts ?? 10,
    grossAmount: gross,
    withholdingTax: tax,
    netAmount: net,
    updatedAt: now,
  };

  await firestore
    .collection("settlements")
    .doc(yearMonth)
    .set({
      ...record,
      closedAt: Timestamp.fromDate(now),
      updatedAt: Timestamp.fromDate(now),
    }, { merge: true });

  return record;
}

export async function confirmSettlement(
  yearMonth: string,
  confirmedBy: string
): Promise<void> {
  const current = await getMonthlySettlement(yearMonth);
  if (!current || current.status !== "closed") {
    throw new Error("마감(closed) 상태의 정산만 확정할 수 있습니다.");
  }
  const now = new Date();
  await firestore.collection("settlements").doc(yearMonth).set(
    {
      status: "confirmed",
      confirmedBy,
      confirmedAt: Timestamp.fromDate(now),
      updatedAt: Timestamp.fromDate(now),
    },
    { merge: true }
  );
}

export async function markPaid(
  yearMonth: string,
  paidBy: string
): Promise<void> {
  const current = await getMonthlySettlement(yearMonth);
  if (!current || (current.status !== "confirmed" && current.status !== "closed")) {
    throw new Error("확정(confirmed)된 정산만 지급 완료 처리할 수 있습니다.");
  }
  const now = new Date();
  await firestore.collection("settlements").doc(yearMonth).set(
    {
      status: "paid",
      paidBy,
      paidAt: Timestamp.fromDate(now),
      updatedAt: Timestamp.fromDate(now),
    },
    { merge: true }
  );
}

export async function raiseSettlementDispute(
  yearMonth: string,
  partnerId: string,
  reason: string
): Promise<void> {
  await firestore.collection("settlement_disputes").add({
    yearMonth,
    partnerId,
    reason,
    status: "open",
    createdAt: Timestamp.fromDate(new Date()),
  });
}
