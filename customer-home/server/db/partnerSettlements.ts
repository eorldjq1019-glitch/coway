import { Timestamp, FieldPath, type DocumentSnapshot } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server"; import { captureServerError } from "../_core/monitoring.js";
import { firestore } from "../_core/firestore.js"; import { computeWithholding } from "../../shared/withholding.js";
import { listReferralUsages } from "./partnerReferrals.js"; import { getCommissionTable, computeCommission } from "./partnerSettings.js";
import { monthKeyKst } from "../../shared/kst.js";
import { getDecryptedBankAccountForExport } from "./partnerBankAccounts.js"; import { encryptLeadField } from "./leadCrypto.js"; import { resolvePartnerOwnerByCode } from "./partnerOwner.js";
import { resolveOwnerNameMap, resolvePartnerName } from "./referralOwnerName.js";

export type SettlementStatus = "open" | "closed" | "confirmed" | "paid";
export interface MonthlySettlementRecord {
  yearMonth: string; status: SettlementStatus; closedAt?: Date; closedBy?: string; confirmedAt?: Date; confirmedBy?: string; paidAt?: Date; paidBy?: string; totalPartners: number; totalContracts: number; grossAmount: number; withholdingTax: number; netAmount: number; idempotencyKey?: string; hqAmount?: number; estimated?: number; updatedAt: Date; unresolved?: number; paidStatus?: string; paidError?: string;
}
export interface PartnerSettlementMonthItem {
  partnerId: string; name: string; cowaySellerCode: string; contracts?: number; estimated: number; hqAmount: number; confirmedAt?: string | null; unmapped: boolean; branchId?: string;
}

export function isWonLead(lead?: { leadStage?: string | null } | null): boolean { return Boolean(lead?.leadStage && (lead.leadStage === "won" || lead.leadStage === "installed")); }

export async function getMonthlySettlement(ym: string): Promise<MonthlySettlementRecord | null> {
  const snap = await firestore.collection("settlements").doc(ym).get();
  if (!snap?.exists) return null;
  const d = snap.data();
  return {
    yearMonth: ym, status: d?.status || "open", closedAt: d?.closedAt?.toDate?.() ?? d?.closedAt, closedBy: d?.closedBy, confirmedAt: d?.confirmedAt?.toDate?.() ?? d?.confirmedAt, confirmedBy: d?.confirmedBy, paidAt: d?.paidAt?.toDate?.() ?? d?.paidAt, paidBy: d?.paidBy, totalPartners: d?.totalPartners || 0, totalContracts: d?.totalContracts || 0, grossAmount: d?.grossAmount || 0, withholdingTax: d?.withholdingTax || 0, netAmount: d?.netAmount || 0, updatedAt: d?.updatedAt?.toDate?.() ?? new Date(), unresolved: d?.unresolved ?? 0, paidStatus: d?.paidStatus, paidError: d?.paidError,
  };
}

export async function getPartnerSettlementSnapshots(ym: string): Promise<Map<string, any>> {
  const map = new Map<string, any>();
  let lastId: string | null = null, pages = 0;
  while (true) {
    if (pages++ > 1000) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "페이지 상한" });
    let q: any = firestore.collection("partnerSettlements").where("yearMonth", "==", ym).orderBy(FieldPath.documentId());
    if (lastId) q = q.startAfter(lastId);
    const pSnap = await q.limit(500).get();
    if (pSnap.empty || !pSnap.docs?.length) break;
    for (const d of pSnap.docs) {
      const data = d.data();
      if (!data?.snapshot) throw new TRPCError({ code: "PRECONDITION_FAILED", message: `파트너(${d.id}) 스냅샷이 존재하지 않습니다.` });
      if (data.partnerId) map.set(data.partnerId, data.snapshot);
      if (data.code) map.set(data.code, data.snapshot);
      map.set(d.id, data.snapshot);
    }
    lastId = pSnap.docs[pSnap.docs.length - 1].id;
    if (pSnap.docs.length < 500) break;
  }
  return map;
}

async function loadConsultMap(cids: (string | undefined)[]): Promise<Map<string, any>> {
  const map = new Map<string, any>(), cleanCids = Array.from(new Set(cids.filter(Boolean) as string[]));
  await Promise.all(cleanCids.map(async (cid) => { const d = await firestore.collection("consultationRequests").doc(cid).get(); if (d?.exists) map.set(cid, d.data()); }));
  return map;
}

function getEarliestUsagesByCid(usages: any[]): Map<string, any> {
  const map = new Map<string, any>();
  for (const u of usages) {
    if (!u.consultationId) continue;
    const prev = map.get(u.consultationId);
    if (!prev || (u.createdAt && prev.createdAt && new Date(u.createdAt).getTime() < new Date(prev.createdAt).getTime())) map.set(u.consultationId, u);
  }
  return map;
}

export async function closeMonth(ym: string, closedBy: string, snapshotData?: Partial<MonthlySettlementRecord>, idempotencyKey?: string): Promise<MonthlySettlementRecord> {
  const docRef = firestore.collection("settlements").doc(ym); const now = new Date(); let record: MonthlySettlementRecord | undefined;
  await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    if (snap?.exists) {
      const data = snap.data();
      if (idempotencyKey && data?.idempotencyKey === idempotencyKey) {
        record = { yearMonth: ym, status: data.status, closedAt: data.closedAt?.toDate?.() ?? data.closedAt, closedBy: data.closedBy, totalPartners: data.totalPartners, totalContracts: data.totalContracts, grossAmount: data.grossAmount, withholdingTax: data.withholdingTax, netAmount: data.netAmount, updatedAt: data.updatedAt?.toDate?.() ?? now, idempotencyKey, unresolved: data.unresolved ?? 0 };
        return;
      }
      if (data?.status && data.status !== "draft" && data.status !== "open") throw new TRPCError({ code: "PRECONDITION_FAILED", message: "초안(draft) 상태의 정산만 마감(closed)할 수 있습니다." });
    }
    let gross = snapshotData?.grossAmount; let contracts = snapshotData?.totalContracts; let partners = snapshotData?.totalPartners; let unresolvedCount = 0;
    if (gross === undefined || contracts === undefined) {
      const [usages, tiers] = await Promise.all([listReferralUsages(), getCommissionTable()]); const targetUsages = usages.filter((u) => u.createdAt && monthKeyKst(u.createdAt) === ym); const earliestByCid = getEarliestUsagesByCid(targetUsages); const consultMap = await loadConsultMap(targetUsages.map((u) => u.consultationId)); const usagesByPartner = new Map<string, string[]>();
      for (const u of targetUsages) { const cid = u.consultationId; if (!cid || earliestByCid.get(cid)?.id !== u.id) { unresolvedCount++; continue; } const consult = consultMap.get(cid); if (!consult || !isWonLead(consult)) { unresolvedCount++; continue; } const list = usagesByPartner.get(u.referralCode) || []; list.push(cid); usagesByPartner.set(u.referralCode, list); }
      partners = usagesByPartner.size; let cCount = 0; let cGross = 0;
      usagesByPartner.forEach((cids) => { cCount += cids.length; cGross += computeCommission(tiers, { contracts: cids.length, referrals: 0 }).grossAmount; });
      contracts = cCount; gross = cGross;
    }
    const finalGross = gross ?? 0; const tax = snapshotData?.withholdingTax ?? computeWithholding(finalGross).total; const net = snapshotData?.netAmount ?? (finalGross - tax);
    record = { yearMonth: ym, status: "closed", closedAt: now, closedBy, totalPartners: partners ?? 0, totalContracts: contracts ?? 0, grossAmount: Math.floor(finalGross), withholdingTax: Math.floor(tax), netAmount: Math.floor(net), updatedAt: now, unresolved: unresolvedCount, ...(idempotencyKey ? { idempotencyKey } : {}) };
    tx.set(docRef, { ...record, closedAt: Timestamp.fromDate(now), updatedAt: Timestamp.fromDate(now) }, { merge: true });
  });
  if (!record) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "정산 마감 실패" });
  return record;
}

export async function confirmSettlement(ym: string, confirmedBy: string, idempotencyKey?: string, options?: { hqAmount?: number; estimated?: number; partnerId?: string }): Promise<{ snapshot?: any; isIdempotent?: boolean }> {
  const now = new Date();
  if (options?.partnerId) {
    const pid = options.partnerId, pRef = firestore.collection("partnerSettlements").doc(`${ym}_${pid}`); let ret: { snapshot?: any; isIdempotent?: boolean } = {};
    const [ownerConsultationId, partnerLabel] = await Promise.all([resolvePartnerOwnerByCode(pid), resolvePartnerName(pid)]);
    const bank = await getDecryptedBankAccountForExport(ownerConsultationId ?? pid);
    await firestore.runTransaction(async (tx) => {
      const existingDoc = await tx.get(pRef) as DocumentSnapshot;
      if (existingDoc?.exists) {
        const ex = existingDoc.data();
        if (ex?.snapshot) {
          if (idempotencyKey && ex.idempotencyKey === idempotencyKey) { ret = { snapshot: ex.snapshot, isIdempotent: true }; return; }
          throw new TRPCError({ code: "CONFLICT", message: "이미 확정된 정산 내역입니다. (멱등키 불일치)" });
        }
      }
      const [tiers, usages] = await Promise.all([getCommissionTable(), listReferralUsages()]); const monthUsages = usages.filter((u) => u.createdAt && monthKeyKst(u.createdAt) === ym); const earliestByCid = getEarliestUsagesByCid(monthUsages); const myUsages = monthUsages.filter((u) => ((u as any).partnerId === pid || u.referralCode === pid)); const consultMap = await loadConsultMap(myUsages.map((u) => u.consultationId));
      let wonCount = 0; const unresolved: Array<{ consultationId?: string; reason: string }> = [];
      for (const u of myUsages) { const cid = u.consultationId; if (!cid) { unresolved.push({ reason: "missing" }); continue; } if (earliestByCid.get(cid)?.id !== u.id) { unresolved.push({ consultationId: cid, reason: "attributedElsewhere" }); continue; } const consult = consultMap.get(cid); if (!consult) { unresolved.push({ consultationId: cid, reason: "missing" }); continue; } if (isWonLead(consult)) wonCount++; else unresolved.push({ consultationId: cid, reason: "notWon" }); }
      const comm = computeCommission(tiers, { contracts: wonCount, referrals: 0 }); const gross = comm.grossAmount; const tax = computeWithholding(gross).total;
      const snapshot = { partnerId: pid, code: pid, partnerName: partnerLabel, bankName: bank?.bankName || "계좌 미등록", accountNumber: (bank?.accountNumber && bank.accountNumber !== "계좌 미등록" ? encryptLeadField(bank.accountNumber) : "계좌 미등록"), contracts: wonCount, unitPrice: comm.contractPerUnit, grossAmount: gross, incomeTax: Math.floor(gross * 0.03), localIncomeTax: Math.floor(gross * 0.003), netPayout: gross - tax, confirmedAt: now, status: "confirmed", unresolved };
      tx.set(pRef, { partnerId: pid, yearMonth: ym, status: "confirmed", confirmedBy, confirmedAt: Timestamp.fromDate(now), updatedAt: Timestamp.fromDate(now), snapshot, contracts: wonCount, grossAmount: gross, netAmount: gross - tax, estimated: options?.estimated ?? gross, hqAmount: options?.hqAmount ?? (gross - tax), ...(idempotencyKey ? { idempotencyKey } : {}) }, { merge: true });
      ret = { snapshot, isIdempotent: false };
    });
    return ret;
  }
  const docRef = firestore.collection("settlements").doc(ym); let retMonthly: { snapshot?: any; isIdempotent?: boolean } = {};
  await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(docRef) as DocumentSnapshot, data = snap?.exists ? snap.data() : null;
    if (data?.status === "confirmed") {
      if (idempotencyKey && data?.idempotencyKey === idempotencyKey) { retMonthly = { snapshot: data, isIdempotent: true }; return; }
      throw new TRPCError({ code: "CONFLICT", message: "이미 확정된 월 정산입니다. (멱등키 불일치)" });
    }
    if (!data || data.status !== "closed") throw new TRPCError({ code: "PRECONDITION_FAILED", message: "마감(closed) 상태의 정산만 확정할 수 있습니다." });
    const updateData: any = { status: "confirmed", confirmedBy, confirmedAt: Timestamp.fromDate(now), updatedAt: Timestamp.fromDate(now), ...(idempotencyKey ? { idempotencyKey } : {}) };
    if (options?.hqAmount !== undefined) updateData.hqAmount = options.hqAmount;
    if (options?.estimated !== undefined) updateData.estimated = options.estimated;
    else if (data.grossAmount !== undefined && data.estimated === undefined) updateData.estimated = data.grossAmount;
    tx.set(docRef, updateData, { merge: true }); retMonthly = { snapshot: { ...data, ...updateData }, isIdempotent: false };
  });
  return retMonthly;
}

export async function markPaid(ym: string, paidBy: string, idempotencyKey?: string, pageSize = 400): Promise<void> {
  const docRef = firestore.collection("settlements").doc(ym), now = new Date(); let alreadyPaid = false;
  await firestore.runTransaction(async (tx) => {
    const snap = await tx.get(docRef) as DocumentSnapshot, data = snap?.exists ? snap.data() : null;
    if (idempotencyKey && data?.idempotencyKey === idempotencyKey && data?.status === "paid" && data?.paidStatus === "paid") { alreadyPaid = true; return; }
    if (!data || (data.status !== "confirmed" && data.paidStatus !== "paying")) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "확정(confirmed)된 정산만 지급 완료 처리할 수 있습니다." });
    tx.set(docRef, { paidStatus: "paying", paidBy, updatedAt: Timestamp.fromDate(now), ...(idempotencyKey ? { idempotencyKey } : {}) }, { merge: true });
  });
  if (alreadyPaid) return;
  try {
    let pages = 0;
    while (pages++ < 1000) {
      const snap = await firestore.collection("partnerSettlements").where("yearMonth", "==", ym).where("status", "==", "confirmed").limit(pageSize).get();
      if (snap.empty || !snap.docs?.length) break;
      await firestore.runTransaction(async (tx) => {
        const fresh = await Promise.all(snap.docs.map((d) => tx.get(d.ref) as Promise<DocumentSnapshot>));
        for (const f of fresh) { const fd = f.data(); if (f.exists && fd?.status === "confirmed" && !fd?.snapshot) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "스냅샷 없는 확정 문서" }); }
        for (const f of fresh) { const fd = f.data(); if (f.exists && fd?.status === "confirmed" && fd?.snapshot) await tx.update(f.ref, { status: "paid", paidAt: Timestamp.fromDate(now), snapshot: { ...fd.snapshot, status: "paid" } }); }
      });
    }
    if (pages > 1000) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "markPaid 페이지 상한(1000) 초과" });
    await firestore.runTransaction(async (tx) => { tx.set(docRef, { status: "paid", paidStatus: "paid", paidAt: Timestamp.fromDate(now), updatedAt: Timestamp.fromDate(now) }, { merge: true }); });
  } catch (err: any) {
    await firestore.runTransaction(async (tx) => { tx.set(docRef, { paidStatus: "paying", paidError: err?.message || String(err), updatedAt: Timestamp.fromDate(now) }, { merge: true }); }).catch((e) => captureServerError(e, { stage: "partnerSettlements.markPaid.flagError" }));
    throw err;
  }
}

export async function raiseSettlementDispute(yearMonth: string, partnerId: string, reason: string): Promise<void> { await firestore.collection("settlement_disputes").add({ yearMonth, partnerId, reason, status: "open", createdAt: Timestamp.fromDate(new Date()) }); }

async function fetchAllDocs(baseQuery: any): Promise<any[]> {
  const docs: any[] = []; let lastId: string | null = null, pages = 0;
  while (true) {
    if (pages++ > 1000) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "페이지 상한" });
    let q = baseQuery.orderBy(FieldPath.documentId());
    if (lastId) q = q.startAfter(lastId);
    const snap = await q.limit(500).get();
    if (snap.empty || !snap.docs?.length) break;
    docs.push(...snap.docs); lastId = snap.docs[snap.docs.length - 1].id;
    if (snap.docs.length < 500) break;
  }
  return docs;
}

export async function listPartnerSettlementsForMonth(ym: string, branchId?: string): Promise<PartnerSettlementMonthItem[]> {
  let pQuery: any = firestore.collection("partnerSettlements").where("yearMonth", "==", ym), rQuery: any = firestore.collection("referralCodes");
  if (branchId) { pQuery = pQuery.where("branchId", "==", branchId); rQuery = rQuery.where("branchId", "==", branchId); }
  const [pDocs, rDocs] = await Promise.all([fetchAllDocs(pQuery), fetchAllDocs(rQuery)]);
  const rRaw = rDocs.map((d) => ({ ...(d.data() || {}), code: d.data()?.code || d.id }));
  const nameMap = await resolveOwnerNameMap(rRaw), map = new Map<string, PartnerSettlementMonthItem>();
  for (const d of rDocs) { const r = d.data(), pid = r.code || d.id;
    map.set(pid, { partnerId: pid, name: nameMap.get(pid) || r.ownerName || r.label || "파트너", cowaySellerCode: r.cowaySellerCode || "", contracts: 0, estimated: 0, hqAmount: 0, confirmedAt: null, unmapped: !r.cowaySellerCode, branchId: r.branchId });
  }
  for (const d of pDocs) {
    const p = d.data(); const pid = p.partnerId || d.id.replace(`${ym}_`, ""); const ex = map.get(pid);
    map.set(pid, {
      partnerId: pid, name: ((p.name || p.snapshot?.partnerName) && !(p.name || p.snapshot?.partnerName).includes("*")) ? (p.name || p.snapshot?.partnerName) : (ex?.name || p.name || p.snapshot?.partnerName || "파트너"), cowaySellerCode: p.cowaySellerCode || ex?.cowaySellerCode || "",
      contracts: p.contracts ?? p.snapshot?.contracts ?? ex?.contracts ?? 0, estimated: p.estimated ?? p.grossAmount ?? p.snapshot?.grossAmount ?? ex?.estimated ?? 0,
      hqAmount: p.hqAmount ?? p.netAmount ?? p.snapshot?.netPayout ?? ex?.hqAmount ?? 0, confirmedAt: p.confirmedAt?.toDate ? p.confirmedAt.toDate().toISOString() : (p.confirmedAt ?? ex?.confirmedAt ?? null),
      unmapped: !(p.cowaySellerCode || ex?.cowaySellerCode), branchId: p.branchId || ex?.branchId,
    });
  }
  return Array.from(map.values());
}
