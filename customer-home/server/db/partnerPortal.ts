import crypto from "crypto";
import { Timestamp } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { ENV } from "../_core/env.js";
import { captureServerError } from "../_core/monitoring.js";
import { computeCommission, getCommissionTiers } from "./partnerSettings.js";
import { DEFAULT_COMMISSION } from "../../shared/commissionDefaults.js";
import type { PartnerPortalInboxItem } from "../../shared/partnerPortalTypes.js";
import { decryptLeadField } from "./leadCrypto.js";

function resolvePartnerPortalSecret(): string {
  const secret = ENV.partnerPortalSecret;
  if (secret && secret.length >= 32) return secret;
  if (ENV.isProduction) throw new Error("[SECURITY] PARTNER_PORTAL_SECRET (32자 이상) 환경변수가 프로덕션에 설정되어야 합니다.");
  return "dev-only-partner-portal-secret-key-32b";
}

const PORTAL_SECRET = resolvePartnerPortalSecret();

// 파트너 지원자 본인 문서는 고객 리드가 아니다 — 추천 리드 목록·통계에서 제외한다(PH16).
export function isPartnerApplicantDoc(d: unknown): boolean {
  const x = (d ?? {}) as { partnerApprovalStatus?: unknown; issuedReferralCode?: unknown; source?: unknown };
  return x.partnerApprovalStatus != null || Boolean(x.issuedReferralCode) || x.source === "partner_application";
}

export interface PartnerPortalTokenPayload { jti?: string; partnerId: string; branchId: string; code: string; exp: number; }

export function generatePartnerPortalToken(
  payload: { partnerId: string; branchId: string; code: string; jti?: string },
  expiresInDays = 30
): string {
  const exp = Math.floor(Date.now() / 1000) + expiresInDays * 24 * 60 * 60;
  const data: PartnerPortalTokenPayload = {
    jti: payload.jti || crypto.randomUUID(), partnerId: payload.partnerId, branchId: payload.branchId || "main", code: payload.code, exp,
  };
  const encodedData = Buffer.from(JSON.stringify(data)).toString("base64url");
  const signature = crypto.createHmac("sha256", PORTAL_SECRET).update(encodedData).digest("base64url");
  return `${encodedData}.${signature}`;
}

export async function recordPortalToken(jti: string, meta: { partnerId: string; branchId?: string; code?: string; exp: number }) {
  await firestore.collection("partnerPortalTokens").doc(jti).set({
    partnerId: meta.partnerId, branchId: meta.branchId || "main", code: meta.code || "", exp: meta.exp,
    createdAt: Timestamp.now(), revokedAt: null,
  });
}

export async function isPortalTokenRevoked(jti: string): Promise<boolean> {
  const snap = await firestore.collection("partnerPortalTokens").doc(jti).get();
  return snap.exists && Boolean(snap.data()?.revokedAt);
}

export async function revokePortalToken(jti: string, reason?: string) {
  await firestore.collection("partnerPortalTokens").doc(jti).set(
    { revokedAt: Timestamp.now(), revocationReason: reason || "admin_revoked" }, { merge: true }
  );
}

export async function verifyPartnerPortalToken(
  token: string
): Promise<PartnerPortalTokenPayload | null> {
  try {
    const [encodedData, signature] = token.split(".");
    if (!encodedData || !signature) return null;
    const expectedSig = crypto.createHmac("sha256", PORTAL_SECRET).update(encodedData).digest("base64url");
    if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig))) return null;
    const payload: PartnerPortalTokenPayload = JSON.parse(Buffer.from(encodedData, "base64url").toString("utf8"));
    if (Date.now() / 1000 > payload.exp) return null;
    if (payload.jti && (await isPortalTokenRevoked(payload.jti))) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function resolvePartnerBranchId(id: string, consultationOnly = false): Promise<string | null> {
  const { consultationDoc } = await import("./collections.js");
  const cSnap = await consultationDoc(id).get();
  if (cSnap.exists) return (cSnap.data() as any)?.branchId || "main";
  if (consultationOnly) return null;
  const [pSnap, uSnap] = await Promise.all([firestore.collection("partners").doc(id).get(), firestore.collection("users").doc(id).get()]);
  return (pSnap.data() as any)?.branchId || (uSnap.data() as any)?.branchId || (pSnap.exists || uSnap.exists ? "main" : null);
}

export interface PartnerPortalSummary {
  partnerId: string; code: string; branchId: string;
  stats: { visitors: number; leads: number; contracts: number; referrals: number; commissionTotal: number; pendingCommission: number; confirmedAt?: string };
  monthlySettlements: Array<{
    month: string; contracts: number; grossAmount: number; withholdingTax: number; netAmount: number;
    status: "paid" | "scheduled" | "review"; estimated?: number; hqAmount?: number;
    confirmedAt?: string | null; paidAt?: string | null;
  }>;
}

import { partnerOwnerOf } from "./partnerOwner.js";

export function referralCodeOwner(cd: any): string | null { return partnerOwnerOf(cd); }

export async function getPartnerPortalSummary(
  partnerId: string,
  code: string,
  branchId?: string
): Promise<PartnerPortalSummary> {
  const codeSnap = await firestore.collection("referralCodes").doc(code).get();
  if (!codeSnap?.exists) {
    throw new TRPCError({ code: "NOT_FOUND", message: "존재하지 않는 추천인 코드입니다." });
  }
  const cd = codeSnap.data();
  if (!cd) {
    throw new TRPCError({ code: "NOT_FOUND", message: "존재하지 않는 추천인 코드입니다." });
  }
  if (cd.enabled === false) throw new TRPCError({ code: "BAD_REQUEST", message: "비활성화된 추천인 코드입니다." });
  const owner = referralCodeOwner(cd);
  if (!owner || owner !== partnerId) {
    throw new TRPCError({ code: "FORBIDDEN", message: "파트너 소유의 추천인 코드가 아닙니다." });
  }
  if (branchId && (!cd.branchId || cd.branchId !== branchId)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "코드 지점과 파트너 지점이 일치하지 않습니다." });
  }

  const snap = await firestore.collection("consultationRequests").where("referralCode", "==", code).limit(500).get();
  const leadDocs = snap.docs.filter((d) => !isPartnerApplicantDoc(d.data()));
  const leadsCount = leadDocs.length;
  let contractsCount = 0;
  let referralsCount = 0;
  leadDocs.forEach((d) => {
    const data = d.data(), st = data?.rewardStatus;
    if (st === "approved" || st === "confirmed" || st === "paid") {
      if (data?.rewardTrack === "contract") contractsCount++;
      else if (data?.rewardTrack === "referral") referralsCount++;
    }
  });

  let monthlySettlements: PartnerPortalSummary["monthlySettlements"] = [];
  let confirmedAt: string | undefined = undefined;
  try {
    const psSnap = await firestore
      .collection("partnerSettlements")
      .where("partnerId", "==", code)
      .orderBy("yearMonth", "desc")
      .limit(12)
      .get();

    monthlySettlements = (psSnap.docs || []).map((doc: any) => {
      const d = doc.data(), ym = d.yearMonth || doc.id.split("_")[0], ca = d.confirmedAt, pa = d.paidAt;
      const st = (d.status === "paid" ? "paid" : d.status === "confirmed" ? "scheduled" : "review") as "paid" | "scheduled" | "review";
      return {
        month: ym, contracts: d.contractsCount || 0, grossAmount: d.estimated || d.grossAmount || 0,
        withholdingTax: d.withholdingTax || 0, netAmount: d.hqAmount || d.netAmount || 0, status: st,
        estimated: d.estimated, hqAmount: d.hqAmount,
        confirmedAt: ca?.toDate ? ca.toDate().toISOString() : ca ? String(ca) : null,
        paidAt: pa?.toDate ? pa.toDate().toISOString() : pa ? String(pa) : null,
      };
    });

    const firstDoc = psSnap.docs[0];
    if (firstDoc?.data()?.confirmedAt) {
      const c = firstDoc.data().confirmedAt;
      confirmedAt = c?.toDate ? c.toDate().toISOString() : String(c);
    }
  } catch (err) {
    captureServerError(err);
    throw err;
  }

  const rawTiers = await getCommissionTiers();
  const commission = computeCommission(rawTiers, { contracts: contractsCount, referrals: referralsCount });
  const commissionTotal = commission.grossAmount;
  const pendingCommission = Math.round(commissionTotal * DEFAULT_COMMISSION.pendingAdvanceRate);

  return {
    partnerId, code, branchId: branchId || cd.branchId || "main", stats: { visitors: leadsCount, leads: leadsCount, contracts: contractsCount, referrals: referralsCount, commissionTotal, pendingCommission, confirmedAt },
    monthlySettlements,
  };
}

export type { PartnerPortalInboxItem };

export async function getPartnerPortalInbox(code: string): Promise<PartnerPortalInboxItem[]> {
  const codeSnap = await firestore.collection("referralCodes").doc(code).get();
  if (codeSnap?.exists && codeSnap.data()?.enabled === false) {
    throw new Error("비활성화된 추천인 코드입니다.");
  }
  const snap = await firestore.collection("consultationRequests").where("referralCode", "==", code).limit(500).get();
  return snap.docs.filter((d) => !isPartnerApplicantDoc(d.data())).map((doc) => {
    const data = doc.data();
    const rawName = decryptLeadField(data.name, false) || "고객";
    const maskedName = rawName.length > 2 ? `${rawName[0]}*${rawName.slice(-1)}` : `${rawName[0]}*`;
    const rawPhone = decryptLeadField(data.phone, false).replace(/\D/g, "") || "01000000000";
    const maskedPhone = rawPhone.length >= 10 ? `${rawPhone.slice(0, 3)}-****-${rawPhone.slice(-4)}` : "010-****-****";
    const createdAt = data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : (typeof data.createdAt === "string" ? data.createdAt : new Date().toISOString());
    return { id: doc.id, maskedName, maskedPhone, status: data.status || "new", createdAt };
  });
}
