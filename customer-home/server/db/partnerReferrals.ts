import { Timestamp } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { consultationDoc } from "./collections.js";
import { fromFirestoreDoc, toFirestoreDoc, type ReferralCode } from "./partnerTypes.js";
import { getCommissionTiers } from "./partnerSettings.js";
import { decryptLeadField } from "./leadCrypto.js";
import { generateRandomReferralCode } from "./referralCodeGenerator.js";
import { cachedRead, invalidateRead } from "./readCache.js";
import {
  computePreviousCodes,
  checkAutoApprovalEligibility,
  toAttributionDispute,
  type ReferralUsage,
  type ApprovePartnerResult,
  type AttributionDispute,
} from "./partnerLifecyclePure.js";

export const clearReferralCache = () => invalidateRead("referral");
export type { ReferralCode, ReferralUsage, ApprovePartnerResult, AttributionDispute };

export async function generateUniqueReferralCode(maxRetries = 5): Promise<string> {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const candidate = generateRandomReferralCode();
    const snap = await firestore.collection("referralCodes").where("code", "==", candidate).limit(1).get();
    if (snap.empty) return candidate;
  }
  throw new Error("추천인 코드 생성에 실패했습니다. 다시 시도해 주세요.");
}

export async function approveConsultationAsPartner(
  consultationId: string, opts?: { mode?: "manual" | "auto"; enabledAt?: Date }
): Promise<ApprovePartnerResult> {
  const consultRef = consultationDoc(consultationId), consultSnap = await consultRef.get();
  if (!consultSnap.exists) throw new Error("존재하지 않는 상담 신청입니다.");
  const consultData = consultSnap.data() ?? {};
  const rawOwnerName = typeof consultData.name === "string" ? consultData.name : (typeof consultData.customerName === "string" ? consultData.customerName : "");
  const decOwnerName = decryptLeadField(rawOwnerName, false), ownerName = decOwnerName && decOwnerName !== "[복호화 오류]" ? decOwnerName : "";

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
    const autoCheck = checkAutoApprovalEligibility(curData, opts);
    if (!autoCheck.allowed) {
      return { code: String(curData.issuedReferralCode || curData.referralCode || ""), newlyApproved: false, skippedReason: autoCheck.skippedReason };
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
    invalidateRead("referral");
  }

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
}

export async function listReferralUsages(referralCode?: string): Promise<ReferralUsage[]> {
  return cachedRead(`referralUsages:${referralCode ?? "all"}`, 60_000, async () => {
    const snap = referralCode
      ? await firestore.collection("referralUsages").where("referralCode", "==", referralCode).limit(2000).get()
      : await firestore.collection("referralUsages").orderBy("createdAt", "desc").limit(2000).get();
    return snap.docs.map((doc) => ({ ...fromFirestoreDoc<ReferralUsage>(doc), customerName: decryptLeadField(fromFirestoreDoc<ReferralUsage>(doc).customerName, false) })).sort((a, b) => (b.createdAt ? new Date(b.createdAt).getTime() : 0) - (a.createdAt ? new Date(a.createdAt).getTime() : 0));
  });
}

export async function listReferralCodes(branchIds?: string[]): Promise<ReferralCode[]> {
  return cachedRead(`referralCodes:${branchIds ? branchIds.slice().sort().join(",") : "all"}`, 60_000, async () => {
    if (!branchIds) return (await firestore.collection("referralCodes").orderBy("createdAt", "desc").limit(2000).get()).docs.map((d) => fromFirestoreDoc<ReferralCode>(d));
    if (branchIds.length === 0) return [];
    const chunks = Array.from({ length: Math.ceil(branchIds.length / 10) }, (_, i) => branchIds.slice(i * 10, (i + 1) * 10));
    const snaps = await Promise.all(chunks.map((c) => firestore.collection("referralCodes").where("branchId", "in", c).limit(2000).get()));
    const docMap = new Map(snaps.flatMap((s) => s.docs).map((d) => [d.id, fromFirestoreDoc<ReferralCode>(d)]));
    return Array.from(docMap.values()).sort((a, b) => (b.createdAt ? new Date(b.createdAt).getTime() : 0) - (a.createdAt ? new Date(a.createdAt).getTime() : 0));
  });
}

export async function createReferralCode(input: { code: string; label: string; ownerName?: string; ownerConsultationId?: string; cowaySellerCode?: string; branchId?: string; phone?: string }): Promise<void> {
  try {
    await firestore.collection("referralCodes").doc(input.code).create(toFirestoreDoc({ code: input.code, label: input.label, ownerName: input.ownerName ?? null, ownerConsultationId: input.ownerConsultationId ?? null, enabled: true, createdAt: new Date(), cowaySellerCode: input.cowaySellerCode ?? null, branchId: input.branchId ?? null, phone: input.phone ?? null }));
    invalidateRead("referral");
  } catch (err: any) {
    if (err?.code === 6 || err?.code === "ALREADY_EXISTS" || String(err?.message || "").includes("ALREADY_EXISTS") || String(err?.message || "").includes("already exists")) throw new TRPCError({ code: "CONFLICT", message: "코드 생성 중 충돌이 발생했습니다. 다시 시도해 주세요." });
    throw err;
  }
}

export async function changeReferralCode(
  oldCode: string,
  newCode: string
): Promise<{ success: boolean; oldCode: string; newCode: string; migratedUsagesCount: number; migratedConsultationCount: number }> {
  const trimmedNew = newCode.trim().toUpperCase(), trimmedOld = oldCode.trim();
  const counts = await firestore.runTransaction(async (tx) => {
    const newByIdRef = firestore.collection("referralCodes").doc(trimmedNew);
    const newByIdSnap = await tx.get(newByIdRef);
    const newByCodeSnap = await tx.get(firestore.collection("referralCodes").where("code", "==", trimmedNew).limit(1));
    if (newByIdSnap.exists || !newByCodeSnap.empty) throw new TRPCError({ code: "CONFLICT", message: "이미 쓰이는 코드입니다." });

    let oldDocRef: FirebaseFirestore.DocumentReference | null = null, oldDocData: Record<string, any> | null = null;
    const oldByIdRef = firestore.collection("referralCodes").doc(trimmedOld);
    const oldByIdSnap = await tx.get(oldByIdRef);
    if (oldByIdSnap.exists) {
      oldDocRef = oldByIdRef; oldDocData = oldByIdSnap.data() ?? {};
    } else {
      const oldByCodeSnap = await tx.get(firestore.collection("referralCodes").where("code", "==", trimmedOld).limit(1));
      if (!oldByCodeSnap.empty) { oldDocRef = oldByCodeSnap.docs[0].ref; oldDocData = oldByCodeSnap.docs[0].data() ?? {}; }
    }
    if (!oldDocRef || !oldDocData) throw new TRPCError({ code: "NOT_FOUND", message: "존재하지 않는 추천인 코드입니다." });

    const usagesQuery = firestore.collection("referralUsages").where("referralCode", "==", trimmedOld);
    const consultQuery = firestore.collection("consultationRequests").where("referralCode", "==", trimmedOld);
    const issuedQuery = firestore.collection("consultationRequests").where("issuedReferralCode", "==", trimmedOld).limit(100);

    const [usagesSnap, consultsSnap, issuedSnap] = await Promise.all([tx.get(usagesQuery), tx.get(consultQuery), tx.get(issuedQuery)]);
    const totalCount = usagesSnap.size + consultsSnap.size + issuedSnap.size;
    if (totalCount > 450) throw new TRPCError({ code: "PRECONDITION_FAILED", message: `이전 대상이 ${totalCount}건으로 한 번에 옮길 수 없습니다. 관리자에게 문의하세요.` });

    const previousCodes = computePreviousCodes(oldDocData.previousCodes, trimmedOld, trimmedNew);
    for (const doc of usagesSnap.docs) tx.update(doc.ref, { referralCode: trimmedNew });
    for (const doc of consultsSnap.docs) tx.update(doc.ref, { referralCode: trimmedNew });
    for (const doc of issuedSnap.docs) tx.update(doc.ref, { issuedReferralCode: trimmedNew });

    tx.create(newByIdRef, { ...oldDocData, code: trimmedNew, previousCodes });
    tx.delete(oldDocRef);
    return { usages: usagesSnap.size, consults: consultsSnap.size };
  });

  invalidateRead("referral");
  return { success: true, oldCode: trimmedOld, newCode: trimmedNew, migratedUsagesCount: counts.usages, migratedConsultationCount: counts.consults };
}

export async function setReferralCodeEnabled(id: string | number, enabled: boolean): Promise<void> {
  await firestore.collection("referralCodes").doc(String(id)).update({ enabled });
  invalidateRead("referral");
}

export async function updatePartnerCowaySellerCode(code: string, cowaySellerCode: string, cowayRegisteredAt?: Date): Promise<void> {
  await firestore.collection("referralCodes").doc(code).set({ cowaySellerCode, cowayRegisteredAt: cowayRegisteredAt ? Timestamp.fromDate(cowayRegisteredAt) : Timestamp.fromDate(new Date()) }, { merge: true });
  invalidateRead("referral");
}

export async function listAttributionDisputes(): Promise<AttributionDispute[]> {
  const snap = await firestore.collection("attributionDisputes").orderBy("createdAt", "desc").limit(50).get();
  return snap.docs.map((d) => toAttributionDispute(d.data(), d.id));
}

export async function recordAttributionDispute(params: { phone: string; firstCode: string; lastCode: string; rule?: "first" | "last"; existingId?: string; phoneHash?: string | null }): Promise<string> {
  const docRef = await firestore.collection("attributionDisputes").add({ phone: params.phone, firstCode: params.firstCode, lastCode: params.lastCode, rule: params.rule || "first", status: "open", createdAt: Timestamp.fromDate(new Date()), existingId: params.existingId ?? null, phoneHash: params.phoneHash ?? null });
  return docRef.id;
}

export { resolveAttributionDispute } from "./attributionResolve.js";
