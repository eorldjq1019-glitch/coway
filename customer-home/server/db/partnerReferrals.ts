import { Timestamp } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { consultationDoc } from "./collections.js";
import { fromFirestoreDoc, toFirestoreDoc, type ReferralCode } from "./partnerTypes.js";
import { getCommissionTiers } from "./partnerSettings.js";
import { decryptLeadField, maskDisplayName } from "./leadCrypto.js";
import { migrateIssuedReferralCode } from "./partnerIssuedCodeMigration.js";

export type { ReferralCode };

export type ReferralUsage = {
  id: string; referralCode: string; consultationId: string; customerName: string; monthlyTotal: number; productIds: string[]; createdAt: Date;
};

const CODE_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export async function generateUniqueReferralCode(maxRetries = 5): Promise<string> {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    let randomPart = "";
    for (let i = 0; i < 6; i++) randomPart += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length));
    const candidate = `CW${randomPart}`;
    const snap = await firestore.collection("referralCodes").where("code", "==", candidate).limit(1).get();
    if (snap.empty) return candidate;
  }
  throw new Error("추천인 코드 생성에 실패했습니다. 다시 시도해 주세요.");
}

export async function approveConsultationAsPartner(consultationId: string): Promise<{ success: boolean; referralCode: string; code: string; branchId?: string; partnerName?: string }> {
  const consultRef = consultationDoc(consultationId);
  const consultSnap = await consultRef.get();
  if (!consultSnap.exists) throw new Error("존재하지 않는 상담 신청입니다.");
  const consultData = consultSnap.data() ?? {};
  const rawOwnerName = typeof consultData.name === "string" ? consultData.name : (typeof consultData.customerName === "string" ? consultData.customerName : "");
  const decryptedName = decryptLeadField(rawOwnerName, false);
  const ownerName = decryptedName ? maskDisplayName(decryptedName) : "";
  if (consultData.partnerApprovalStatus === "approved" && (consultData.issuedReferralCode || consultData.referralCode)) {
    const existingCode = String(consultData.issuedReferralCode || consultData.referralCode);
    return { success: true, referralCode: existingCode, code: existingCode, branchId: (consultData.branchId as string) || "main", partnerName: ownerName || "파트너" };
  }

  let commissionRate: number | null = null;
  try {
    const tiers = await getCommissionTiers();
    const defaultTier = tiers[tiers.length - 1] ?? tiers[0];
    commissionRate = (defaultTier as any)?.perUnitKrw ?? (defaultTier as any)?.rate ?? null;
  } catch { commissionRate = null; }

  const code = await generateUniqueReferralCode(5);
  const now = new Date();
  const codeRef = firestore.collection("referralCodes").doc(code);

  await firestore.runTransaction(async (tx) => {
    const curSnap = await tx.get(consultRef);
    if (!curSnap.exists) throw new Error("존재하지 않는 상담 신청입니다.");
    const curData = curSnap.data() ?? {};
    if (curData.partnerApprovalStatus === "approved" && (curData.issuedReferralCode || curData.referralCode)) return;
    const codeSnap = await tx.get(codeRef);
    if (codeSnap.exists) throw new Error("이미 존재하는 추천인 코드입니다.");

    const branchId = (curData.branchId as string) || "main";
    tx.set(codeRef, toFirestoreDoc({
      code, label: ownerName || "파트너스", ownerName: ownerName || null, partnerId: consultationId,
      partnerName: ownerName || "파트너스", commissionRate, ownerConsultationId: consultationId,
      enabled: true, createdAt: now, branchId,
    }));
    tx.update(consultRef, { partnerApprovalStatus: "approved", issuedReferralCode: code, updatedAt: Timestamp.fromDate(now) });
  });

  await firestore.collection("consultationEvents").add(toFirestoreDoc({ consultationId, eventType: "partner_approved", detail: `파트너스 승인 완료 (추천인 코드: ${code})`, createdAt: now }));
  return { success: true, referralCode: code, code, branchId: (consultData.branchId as string) || "main", partnerName: ownerName || "파트너" };
}

export async function rejectConsultationAsPartner(consultationId: string): Promise<void> {
  const consultSnap = await consultationDoc(consultationId).get();
  if (!consultSnap.exists) throw new Error("존재하지 않는 상담 신청입니다.");
  const now = new Date();
  await consultationDoc(consultationId).update({ partnerApprovalStatus: "rejected", updatedAt: Timestamp.fromDate(now) });
  await firestore.collection("consultationEvents").add(toFirestoreDoc({ consultationId, eventType: "partner_rejected", detail: "파트너스 승인이 거절되었습니다.", createdAt: now }));
}

export async function listReferralUsages(referralCode?: string): Promise<ReferralUsage[]> {
  let q: FirebaseFirestore.Query = firestore.collection("referralUsages");
  if (referralCode) q = q.where("referralCode", "==", referralCode);
  const snap = await q.get();
  if (snap.empty) return [];
  return snap.docs.map((doc) => { const u = fromFirestoreDoc<ReferralUsage>(doc); return { ...u, customerName: decryptLeadField(u.customerName, false) }; })
    .sort((a, b) => (b.createdAt ? new Date(b.createdAt).getTime() : 0) - (a.createdAt ? new Date(a.createdAt).getTime() : 0));
}

export async function listReferralCodes(branchIds?: string[]): Promise<ReferralCode[]> {
  if (branchIds !== undefined) {
    if (branchIds.length === 0) return [];
    const chunks: string[][] = [];
    for (let i = 0; i < branchIds.length; i += 10) chunks.push(branchIds.slice(i, i + 10));
    const snaps = await Promise.all(chunks.map((chunk) => firestore.collection("referralCodes").where("branchId", "in", chunk).get()));
    const docMap = new Map<string, FirebaseFirestore.DocumentSnapshot>();
    for (const s of snaps) for (const d of s.docs) docMap.set(d.id, d);
    return Array.from(docMap.values()).map((doc) => fromFirestoreDoc<ReferralCode>(doc))
      .sort((a, b) => (b.createdAt ? new Date(b.createdAt).getTime() : 0) - (a.createdAt ? new Date(a.createdAt).getTime() : 0));
  }
  const snap = await firestore.collection("referralCodes").orderBy("createdAt", "desc").get();
  return snap.docs.map((doc) => fromFirestoreDoc<ReferralCode>(doc));
}

export async function createReferralCode(input: { code: string; label: string; ownerName?: string; ownerConsultationId?: string; cowaySellerCode?: string; branchId?: string; phone?: string }): Promise<void> {
  await firestore.collection("referralCodes").add(toFirestoreDoc({
    code: input.code, label: input.label, ownerName: input.ownerName ?? null, ownerConsultationId: input.ownerConsultationId ?? null, enabled: true, createdAt: new Date(), cowaySellerCode: input.cowaySellerCode ?? null, branchId: input.branchId ?? null, phone: input.phone ?? null,
  }));
}

export async function changeReferralCode(oldCode: string, newCode: string): Promise<{ success: boolean; oldCode: string; newCode: string; migratedUsagesCount: number; migratedConsultationCount: number }> {
  const trimmedNew = newCode.trim().toUpperCase(), trimmedOld = oldCode.trim();
  const newByCodeSnap = await firestore.collection("referralCodes").where("code", "==", trimmedNew).limit(1).get();
  if (!newByCodeSnap.empty) throw new Error("이미 사용 중인 추천인 코드입니다.");
  const newByIdSnap = await firestore.collection("referralCodes").doc(trimmedNew).get();
  if (newByIdSnap.exists) throw new Error("이미 사용 중인 추천인 코드입니다.");

  let oldDocRef: FirebaseFirestore.DocumentReference | null = null, oldDocData: Record<string, unknown> | null = null;
  const oldById = await firestore.collection("referralCodes").doc(trimmedOld).get();
  if (oldById.exists) { oldDocRef = oldById.ref; oldDocData = oldById.data() ?? {}; }
  else {
    const oldByCode = await firestore.collection("referralCodes").where("code", "==", trimmedOld).limit(1).get();
    if (!oldByCode.empty) { oldDocRef = oldByCode.docs[0].ref; oldDocData = oldByCode.docs[0].data() ?? {}; }
  }
  if (!oldDocRef || !oldDocData) throw new Error("존재하지 않는 추천인 코드입니다.");

  const usagesQuery = firestore.collection("referralUsages").where("referralCode", "==", trimmedOld);
  const consultQuery = firestore.collection("consultationRequests").where("referralCode", "==", trimmedOld);

  const [usagesCount, consultCount] = await Promise.all([
    "count" in usagesQuery && typeof usagesQuery.count === "function"
      ? usagesQuery.count().get().then((s) => s.data().count)
      : usagesQuery.get().then((s) => s.size),
    "count" in consultQuery && typeof consultQuery.count === "function"
      ? consultQuery.count().get().then((s) => s.data().count)
      : consultQuery.get().then((s) => s.size),
  ]);
  const totalCount = usagesCount + consultCount;

  if (totalCount > 450) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: `이전 대상이 ${totalCount}건으로 한 번에 옮길 수 없습니다. 관리자에게 문의하세요.`,
    });
  }

  const [usagesSnap, consultsSnap] = await Promise.all([usagesQuery.get(), consultQuery.get()]);
  const batch = firestore.batch();
  for (const doc of usagesSnap.docs) batch.update(doc.ref, { referralCode: trimmedNew });
  for (const doc of consultsSnap.docs) batch.update(doc.ref, { referralCode: trimmedNew });
  await migrateIssuedReferralCode(batch, trimmedOld, trimmedNew);

  if (oldDocRef.id === trimmedOld) {
    batch.set(firestore.collection("referralCodes").doc(trimmedNew), { ...oldDocData, code: trimmedNew });
    batch.delete(oldDocRef);
  } else {
    batch.update(oldDocRef, { code: trimmedNew });
  }
  await batch.commit();

  return { success: true, oldCode: trimmedOld, newCode: trimmedNew, migratedUsagesCount: usagesSnap.size, migratedConsultationCount: consultsSnap.size };
}

export async function setReferralCodeEnabled(id: string | number, enabled: boolean): Promise<void> {
  await firestore.collection("referralCodes").doc(String(id)).update({ enabled });
}

export async function updatePartnerCowaySellerCode(code: string, cowaySellerCode: string, cowayRegisteredAt?: Date): Promise<void> {
  await firestore.collection("referralCodes").doc(code).set({
    cowaySellerCode, cowayRegisteredAt: cowayRegisteredAt ? Timestamp.fromDate(cowayRegisteredAt) : Timestamp.fromDate(new Date()),
  }, { merge: true });
}

export interface AttributionDispute {
  id: string; phone: string; firstCode: string; lastCode: string; rule: "first" | "last";
  status: "open" | "resolved"; resolvedCode?: string; resolvedBy?: string; resolvedAt?: Date; createdAt: Date; existingId?: string; samePhone: boolean;
}

export async function listAttributionDisputes(): Promise<AttributionDispute[]> {
  const snap = await firestore.collection("attributionDisputes").orderBy("createdAt", "desc").limit(50).get();
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id, phone: data.phone || "", firstCode: data.firstCode || "", lastCode: data.lastCode || "", rule: data.rule || "first",
      status: data.status || "open", resolvedCode: data.resolvedCode, resolvedBy: data.resolvedBy, existingId: data.existingId || undefined, samePhone: Boolean(data.phoneHash),
      resolvedAt: data.resolvedAt?.toDate ? data.resolvedAt.toDate() : undefined, createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : new Date(),
    };
  });
}

export async function recordAttributionDispute(params: { phone: string; firstCode: string; lastCode: string; rule?: "first" | "last"; existingId?: string; phoneHash?: string | null }): Promise<string> {
  const docRef = await firestore.collection("attributionDisputes").add({ phone: params.phone, firstCode: params.firstCode, lastCode: params.lastCode, rule: params.rule || "first", status: "open", createdAt: Timestamp.fromDate(new Date()), existingId: params.existingId ?? null, phoneHash: params.phoneHash ?? null });
  return docRef.id;
}

export async function resolveAttributionDispute(disputeId: string, resolvedCode: string, resolvedBy: string): Promise<void> {
  await firestore.collection("attributionDisputes").doc(String(disputeId)).set({ status: "resolved", resolvedCode, resolvedBy, resolvedAt: Timestamp.fromDate(new Date()) }, { merge: true });
}
