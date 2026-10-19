import { Timestamp } from "firebase-admin/firestore"; import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js"; import { consultationDoc } from "./collections.js";
import { fromFirestoreDoc, toFirestoreDoc, type ReferralCode } from "./partnerTypes.js";
import { getCommissionTiers } from "./partnerSettings.js"; import { decryptLeadField, maskDisplayName } from "./leadCrypto.js";
import { migrateIssuedReferralCode } from "./partnerIssuedCodeMigration.js"; import { generateRandomReferralCode } from "./referralCodeGenerator.js";

export type { ReferralCode };
export type ReferralUsage = { id: string; referralCode: string; consultationId: string; customerName: string; monthlyTotal: number; productIds: string[]; createdAt: Date; };
export interface ApprovePartnerResult { success: boolean; referralCode: string; code: string; branchId?: string; partnerName?: string; newlyApproved: boolean; skippedReason?: string; }

export async function generateUniqueReferralCode(maxRetries = 5): Promise<string> {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const candidate = generateRandomReferralCode();
    const snap = await firestore.collection("referralCodes").where("code", "==", candidate).limit(1).get();
    if (snap.empty) return candidate;
  }
  throw new Error("추천인 코드 생성에 실패했습니다. 다시 시도해 주세요.");
}

export async function approveConsultationAsPartner(consultationId: string, opts?: { mode?: "manual" | "auto"; enabledAt?: Date }): Promise<ApprovePartnerResult> {
  const consultRef = consultationDoc(consultationId), consultSnap = await consultRef.get();
  if (!consultSnap.exists) throw new Error("존재하지 않는 상담 신청입니다.");
  const consultData = consultSnap.data() ?? {};
  const rawOwnerName = typeof consultData.name === "string" ? consultData.name : (typeof consultData.customerName === "string" ? consultData.customerName : "");
  const decName = decryptLeadField(rawOwnerName, false), ownerName = decName ? maskDisplayName(decName) : "";
  if (consultData.partnerApprovalStatus === "approved" && (consultData.issuedReferralCode || consultData.referralCode)) {
    const existingCode = String(consultData.issuedReferralCode || consultData.referralCode);
    return { success: true, referralCode: existingCode, code: existingCode, branchId: (consultData.branchId as string) || "main", partnerName: ownerName || "세컨드잡 회원", newlyApproved: false };
  }

  let commissionRate: number | null = null;
  try {
    const tiers = await getCommissionTiers(), defaultTier = tiers[tiers.length - 1] ?? tiers[0];
    commissionRate = (defaultTier as any)?.perUnitKrw ?? (defaultTier as any)?.rate ?? null;
  } catch { commissionRate = null; }

  const code = await generateUniqueReferralCode(5), now = new Date(), codeRef = firestore.collection("referralCodes").doc(code);

  const txRes = await firestore.runTransaction(async (tx) => {
    const curSnap = await tx.get(consultRef);
    if (!curSnap.exists) throw new Error("존재하지 않는 상담 신청입니다.");
    const curData = curSnap.data() ?? {};
    if (curData.partnerApprovalStatus === "approved" && (curData.issuedReferralCode || curData.referralCode)) {
      return { code: String(curData.issuedReferralCode || curData.referralCode), newlyApproved: false };
    }
    if (opts?.mode === "auto") {
      const isPending = curData.partnerApprovalStatus === "pending", isSourcePartner = curData.source === "partner_application";
      const ca = curData.createdAt, cd = ca?.toDate ? ca.toDate() : (ca instanceof Date ? ca : (ca ? new Date(ca) : null));
      const isAfterEnabled = !opts.enabledAt || (cd ? cd.getTime() >= opts.enabledAt.getTime() : false);
      if (!isPending || !isSourcePartner || !isAfterEnabled) return { code: String(curData.issuedReferralCode || curData.referralCode || ""), newlyApproved: false, skippedReason: !isPending ? "not_pending" : (!isSourcePartner ? "not_partner_application" : "before_enabled_at") };
    }
    const codeSnap = await tx.get(codeRef);
    if (codeSnap.exists) throw new Error("이미 존재하는 추천인 코드입니다.");

    const branchId = (curData.branchId as string) || "main";
    tx.set(codeRef, toFirestoreDoc({
      code, label: ownerName || "세컨드잡 회원", ownerName: ownerName || null, partnerId: consultationId,
      partnerName: ownerName || "세컨드잡 회원", commissionRate, ownerConsultationId: consultationId,
      enabled: true, createdAt: now, branchId,
    }));
    tx.update(consultRef, { partnerApprovalStatus: "approved", issuedReferralCode: code, updatedAt: Timestamp.fromDate(now) });
    return { code, newlyApproved: true };
  });

  const finalCode = txRes.code || code;
  if (txRes.newlyApproved) {
    await firestore.collection("consultationEvents").add(toFirestoreDoc({
      consultationId, eventType: "partner_approved", detail: `세컨드잡 회원 승인 완료 (추천인 코드: ${finalCode})`, createdAt: now,
    }));
  }
  clearReferralCache();
  return {
    success: txRes.newlyApproved || Boolean(txRes.code), referralCode: finalCode, code: finalCode,
    branchId: (consultData.branchId as string) || "main", partnerName: ownerName || "세컨드잡 회원",
    newlyApproved: txRes.newlyApproved, skippedReason: txRes.skippedReason,
  };
}

export async function rejectConsultationAsPartner(consultationId: string): Promise<void> {
  const consultSnap = await consultationDoc(consultationId).get();
  if (!consultSnap.exists) throw new Error("존재하지 않는 상담 신청입니다.");
  const now = new Date();
  await consultationDoc(consultationId).update({ partnerApprovalStatus: "rejected", updatedAt: Timestamp.fromDate(now) });
  await firestore.collection("consultationEvents").add(toFirestoreDoc({ consultationId, eventType: "partner_rejected", detail: "파트너스 승인이 거절되었습니다.", createdAt: now }));
  clearReferralCache();
}
const usagesCache = new Map<string, { data: ReferralUsage[]; cachedAt: number }>(), codesCache = new Map<string, { data: ReferralCode[]; cachedAt: number }>();
export function clearReferralCache(): void { usagesCache.clear(); codesCache.clear(); }
export async function listReferralUsages(referralCode?: string): Promise<ReferralUsage[]> {
  const cacheKey = referralCode || "__all__", now = Date.now(), hit = usagesCache.get(cacheKey);
  if (hit && now - hit.cachedAt < 60_000) return hit.data;
  const qCode: any = referralCode ? firestore.collection("referralUsages").where("referralCode", "==", referralCode) : null;
  const qAll: any = !referralCode ? (typeof firestore.collection("referralUsages").orderBy === "function" ? firestore.collection("referralUsages").orderBy("createdAt", "desc") : firestore.collection("referralUsages")) : null;
  const qTarget: any = qCode || qAll;
  const snap = await (typeof qTarget.limit === "function" ? qTarget.limit(2000) : qTarget).get();
  if (snap.empty) { usagesCache.set(cacheKey, { data: [], cachedAt: now }); return []; }
  const result = snap.docs.map((doc: any) => { const u = fromFirestoreDoc<ReferralUsage>(doc); return { ...u, customerName: decryptLeadField(u.customerName, false) }; })
    .sort((a: any, b: any) => (b.createdAt ? new Date(b.createdAt).getTime() : 0) - (a.createdAt ? new Date(a.createdAt).getTime() : 0));
  usagesCache.set(cacheKey, { data: result, cachedAt: now });
  return result;
}

export async function listReferralCodes(branchIds?: string[]): Promise<ReferralCode[]> {
  const cacheKey = branchIds ? [...branchIds].sort().join(",") : "__all__", now = Date.now(), hit = codesCache.get(cacheKey);
  if (hit && now - hit.cachedAt < 60_000) return hit.data;
  let result: ReferralCode[];
  if (branchIds !== undefined) {
    if (branchIds.length === 0) return [];
    const chunks: string[][] = [];
    for (let i = 0; i < branchIds.length; i += 10) chunks.push(branchIds.slice(i, i + 10));
    const snaps = await Promise.all(chunks.map((c) => {
      let q: any = firestore.collection("referralCodes").where("branchId", "in", c);
      if (typeof q.orderBy === "function") q = q.orderBy("createdAt", "desc");
      return (typeof q.limit === "function" ? q.limit(2000) : q).get();
    }));
    const docMap = new Map<string, FirebaseFirestore.DocumentSnapshot>();
    for (const s of snaps) for (const d of s.docs) docMap.set(d.id, d);
    result = Array.from(docMap.values()).map((d) => fromFirestoreDoc<ReferralCode>(d)).sort((a, b) => (b.createdAt ? new Date(b.createdAt).getTime() : 0) - (a.createdAt ? new Date(a.createdAt).getTime() : 0)).slice(0, 2000);
  } else {
    let q: any = firestore.collection("referralCodes");
    if (typeof q.orderBy === "function") q = q.orderBy("createdAt", "desc");
    result = (await (typeof q.limit === "function" ? q.limit(2000) : q).get()).docs.map((d: any) => fromFirestoreDoc<ReferralCode>(d));
  }
  codesCache.set(cacheKey, { data: result, cachedAt: now });
  return result;
}
listReferralUsages.clearCache = clearReferralCache; listReferralCodes.clearCache = clearReferralCache;

export async function createReferralCode(input: { code: string; label: string; ownerName?: string; ownerConsultationId?: string; cowaySellerCode?: string; branchId?: string; phone?: string }): Promise<void> {
  try {
    await firestore.collection("referralCodes").doc(input.code).create(toFirestoreDoc({ code: input.code, label: input.label, ownerName: input.ownerName ?? null, ownerConsultationId: input.ownerConsultationId ?? null, enabled: true, createdAt: new Date(), cowaySellerCode: input.cowaySellerCode ?? null, branchId: input.branchId ?? null, phone: input.phone ?? null }));
    clearReferralCache();
  } catch (err: any) {
    if (err?.code === 6 || err?.code === "ALREADY_EXISTS" || String(err?.message || "").includes("ALREADY_EXISTS") || String(err?.message || "").includes("already exists")) throw new TRPCError({ code: "CONFLICT", message: "코드 생성 중 충돌이 발생했습니다. 다시 시도해 주세요." });
    throw err;
  }
}

export async function changeReferralCode(oldCode: string, newCode: string): Promise<{ success: boolean; oldCode: string; newCode: string; migratedUsagesCount: number; migratedConsultationCount: number }> {
  const trimmedNew = newCode.trim().toUpperCase(), trimmedOld = oldCode.trim();
  const [newByCodeSnap, newByIdSnap] = await Promise.all([firestore.collection("referralCodes").where("code", "==", trimmedNew).limit(1).get(), firestore.collection("referralCodes").doc(trimmedNew).get()]);
  if (!newByCodeSnap.empty || newByIdSnap.exists) throw new Error("이미 사용 중인 추천인 코드입니다.");
  let oldDocRef: FirebaseFirestore.DocumentReference | null = null, oldDocData: Record<string, unknown> | null = null;
  const oldById = await firestore.collection("referralCodes").doc(trimmedOld).get();
  if (oldById.exists) { oldDocRef = oldById.ref; oldDocData = oldById.data() ?? {}; } else {
    const oldByCode = await firestore.collection("referralCodes").where("code", "==", trimmedOld).limit(1).get();
    if (!oldByCode.empty) { oldDocRef = oldByCode.docs[0].ref; oldDocData = oldByCode.docs[0].data() ?? {}; }
  }
  if (!oldDocRef || !oldDocData) throw new Error("존재하지 않는 추천인 코드입니다.");
  const usagesQuery = firestore.collection("referralUsages").where("referralCode", "==", trimmedOld);
  const consultQuery = firestore.collection("consultationRequests").where("referralCode", "==", trimmedOld);
  const [usagesCount, consultCount] = await Promise.all([
    "count" in usagesQuery && typeof usagesQuery.count === "function" ? usagesQuery.count().get().then((s) => s.data().count) : usagesQuery.get().then((s) => s.size),
    "count" in consultQuery && typeof consultQuery.count === "function" ? consultQuery.count().get().then((s) => s.data().count) : consultQuery.get().then((s) => s.size),
  ]);
  const totalCount = usagesCount + consultCount;
  if (totalCount > 450) throw new TRPCError({ code: "PRECONDITION_FAILED", message: `이전 대상이 ${totalCount}건으로 한 번에 옮길 수 없습니다. 관리자에게 문의하세요.` });
  const [usagesSnap, consultsSnap] = await Promise.all([usagesQuery.get(), consultQuery.get()]);
  const batch = firestore.batch();
  for (const doc of usagesSnap.docs) batch.update(doc.ref, { referralCode: trimmedNew });
  for (const doc of consultsSnap.docs) batch.update(doc.ref, { referralCode: trimmedNew });
  await migrateIssuedReferralCode(batch, trimmedOld, trimmedNew);
  if (oldDocRef.id === trimmedOld) { batch.set(firestore.collection("referralCodes").doc(trimmedNew), { ...oldDocData, code: trimmedNew }); batch.delete(oldDocRef); }
  else { batch.update(oldDocRef, { code: trimmedNew }); }
  await batch.commit();
  clearReferralCache();
  return { success: true, oldCode: trimmedOld, newCode: trimmedNew, migratedUsagesCount: usagesSnap.size, migratedConsultationCount: consultsSnap.size };
}

export async function setReferralCodeEnabled(id: string | number, enabled: boolean): Promise<void> {
  await firestore.collection("referralCodes").doc(String(id)).update({ enabled });
  clearReferralCache();
}

export async function updatePartnerCowaySellerCode(code: string, cowaySellerCode: string, cowayRegisteredAt?: Date): Promise<void> {
  const ts = cowayRegisteredAt ? Timestamp.fromDate(cowayRegisteredAt) : Timestamp.fromDate(new Date());
  await firestore.collection("referralCodes").doc(code).set({ cowaySellerCode, cowayRegisteredAt: ts }, { merge: true });
  clearReferralCache();
}

export interface AttributionDispute {
  id: string; phone: string; firstCode: string; lastCode: string; rule: "first" | "last"; status: "open" | "resolved"; resolvedCode?: string; resolvedBy?: string; resolvedAt?: Date; createdAt: Date; existingId?: string; samePhone: boolean;
}

export async function listAttributionDisputes(): Promise<AttributionDispute[]> {
  const snap = await firestore.collection("attributionDisputes").orderBy("createdAt", "desc").limit(50).get();
  return snap.docs.map((d) => {
    const data = d.data();
    return { id: d.id, phone: data.phone || "", firstCode: data.firstCode || "", lastCode: data.lastCode || "", rule: data.rule || "first", status: data.status || "open", resolvedCode: data.resolvedCode, resolvedBy: data.resolvedBy, existingId: data.existingId || undefined, samePhone: Boolean(data.phoneHash), resolvedAt: data.resolvedAt?.toDate ? data.resolvedAt.toDate() : undefined, createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date() };
  });
}

export async function recordAttributionDispute(params: { phone: string; firstCode: string; lastCode: string; rule?: "first" | "last"; existingId?: string; phoneHash?: string | null }): Promise<string> {
  const docRef = await firestore.collection("attributionDisputes").add({ phone: params.phone, firstCode: params.firstCode, lastCode: params.lastCode, rule: params.rule || "first", status: "open", createdAt: Timestamp.fromDate(new Date()), existingId: params.existingId ?? null, phoneHash: params.phoneHash ?? null });
  return docRef.id;
}
export async function resolveAttributionDispute(disputeId: string, resolvedCode: string, resolvedBy: string): Promise<void> {
  await firestore.collection("attributionDisputes").doc(String(disputeId)).set({ status: "resolved", resolvedCode, resolvedBy, resolvedAt: Timestamp.fromDate(new Date()) }, { merge: true });
}
