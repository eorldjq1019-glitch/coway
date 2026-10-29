import crypto from "crypto";
import { Timestamp } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { ENV } from "../_core/env.js";
import { captureServerError } from "../_core/monitoring.js";
import { DEFAULT_COMMISSION } from "../../shared/commissionDefaults.js";
import type { PartnerPortalInboxItem } from "../../shared/partnerPortalTypes.js";
import { decryptLeadField } from "./leadCrypto.js";
import { isPartnerApplication } from "../leadSourceMatch.js";
import { consultationDoc } from "./collections.js";
import { getMonthProjection } from "./settlementProjection.js";
import { monthKeyKst } from "../../shared/kst.js";
import { partnerOwnerOf } from "./partnerOwner.js";
import { hashLeadToken } from "../../shared/tokenHash.js";
import { deduplicateMonthlySettlements } from "./partnerLifecyclePure.js";
import { isPartnerPortalLinkLocked } from "./partnerContractGate.js";

function resolvePartnerPortalSecret(): string {
  const s = ENV.partnerPortalSecret;
  if (s && s.length >= 32) return s;
  if (ENV.isProduction) throw new Error("[SECURITY] PARTNER_PORTAL_SECRET 설정 필요");
  return "dev-only-partner-portal-secret-key-32b";
}
const PORTAL_SECRET = resolvePartnerPortalSecret();

export function isPartnerApplicantDoc(d: unknown): boolean { return isPartnerApplication(d); }
export interface PartnerPortalTokenPayload { jti?: string; partnerId: string; branchId: string; code: string; exp: number; }

export function generatePartnerPortalToken(
  payload: { partnerId: string; branchId?: string; code: string; jti?: string },
  expiresInDays = 30
): string {
  const exp = Math.floor(Date.now() / 1000) + expiresInDays * 24 * 60 * 60;
  const data: PartnerPortalTokenPayload = { jti: payload.jti || crypto.randomUUID(), partnerId: payload.partnerId, branchId: payload.branchId || "main", code: payload.code, exp };
  const encoded = Buffer.from(JSON.stringify(data)).toString("base64url");
  const sig = crypto.createHmac("sha256", PORTAL_SECRET).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export async function recordPortalToken(jti: string, meta: { partnerId: string; branchId?: string; code?: string; exp: number }) {
  await firestore.collection("partnerPortalTokens").doc(jti).set({ partnerId: meta.partnerId, branchId: meta.branchId || "main", code: meta.code || "", issuedAt: Timestamp.now(), expiresAt: Timestamp.fromMillis(meta.exp * 1000), revokedAt: null });
  try { await firestore.collection("consultationRequests").doc(meta.partnerId).update({ portalReissueRequestedAt: null }); } catch (e: any) {
    if (e?.code !== 5) captureServerError(e, { stage: "partnerPortal.clearReissueRequest" }); // 5 = NOT_FOUND
  }
}

export async function isPortalTokenRevoked(jti: string): Promise<boolean> {
  const snap = await firestore.collection("partnerPortalTokens").doc(jti).get();
  return Boolean(snap?.exists && snap.data()?.revokedAt);
}

export async function revokePortalToken(jti: string, reason?: string) {
  await firestore.collection("partnerPortalTokens").doc(jti).set({ revokedAt: Timestamp.now(), revocationReason: reason || "admin_revoked" }, { merge: true });
}

export async function verifyPartnerPortalToken(token: string): Promise<PartnerPortalTokenPayload | null> {
  try {
    const [encoded, sig] = token.split(".");
    if (!encoded || !sig) return null;
    const expected = crypto.createHmac("sha256", PORTAL_SECRET).update(encoded).digest("base64url");
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const payload: any = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (Date.now() / 1000 > payload.exp || typeof payload.jti !== "string" || !payload.jti.trim() || await isPortalTokenRevoked(payload.jti) || !payload.code || typeof payload.code !== "string") return null;
    const codeSnap = await firestore.collection("referralCodes").doc(payload.code).get();
    if (!codeSnap?.exists || !codeSnap.data() || codeSnap.data()?.enabled === false || codeSnap.data()?.withdrawnAt) return null;
    return payload as PartnerPortalTokenPayload;
  } catch { return null; }
}

export async function resolvePartnerBranchId(id: string, consultationOnly = false): Promise<string | null> {
  const cSnap = await consultationDoc(id).get();
  if (cSnap?.exists) return (cSnap.data() as any)?.branchId || "main";
  if (consultationOnly) return null;
  const [pSnap, uSnap] = await Promise.all([firestore.collection("partners").doc(id).get(), firestore.collection("users").doc(id).get()]);
  return (pSnap?.data() as any)?.branchId || (uSnap?.data() as any)?.branchId || (pSnap?.exists || uSnap?.exists ? "main" : null);
}

export function referralCodeOwner(docData: any): string | null { return partnerOwnerOf(docData); }

export interface PartnerPortalSummary {
  partnerId: string; code: string; branchId: string;
  stats: { visitors: number; leads: number; contracts: number; referrals: number; commissionTotal: number; pendingCommission: number; confirmedAt?: string; commissionIsEstimate?: boolean; };
  monthlySettlements: Array<{ month: string; contracts: number; grossAmount: number; withholdingTax: number; netAmount: number; status: "scheduled" | "paid" | "review"; confirmedAt?: string | null; paidAt?: string | null; estimated?: number; hqAmount?: number; isEstimate?: boolean; }>;
  contract?: { status: "none" | "sent" | "signed" | "declined" | "expired"; url: string | null; signedAt: string | null; };
  linkLockedByContract?: boolean;
}

export async function getPartnerPortalSummary(partnerId: string, code: string, branchId?: string): Promise<PartnerPortalSummary> {
  const codeSnap = await firestore.collection("referralCodes").doc(code).get();
  if (!codeSnap?.exists) throw new TRPCError({ code: "NOT_FOUND", message: "존재하지 않는 추천인 코드입니다." });
  const cd = codeSnap.data();
  if (!cd) throw new TRPCError({ code: "NOT_FOUND", message: "존재하지 않는 추천인 코드입니다." });
  if (cd.enabled === false) throw new TRPCError({ code: "BAD_REQUEST", message: "비활성화된 추천인 코드입니다." });
  const owner = referralCodeOwner(cd);
  if (!owner || owner !== partnerId) throw new TRPCError({ code: "FORBIDDEN", message: "파트너 소유의 추천인 코드가 아닙니다." });
  if (branchId && (!cd.branchId || cd.branchId !== branchId)) throw new TRPCError({ code: "FORBIDDEN", message: "코드 지점과 파트너 지점이 일치하지 않습니다." });

  const snap = await firestore.collection("consultationRequests").where("referralCode", "==", code).limit(500).get();
  const leadsCount = snap.docs.filter((d) => !isPartnerApplicantDoc(d.data())).length;
  const currentYm = monthKeyKst();
  const currentProj = (await getMonthProjection(currentYm, { partnerCode: code })).find((p) => p.partnerCode === code);

  let monthlySettlements: PartnerPortalSummary["monthlySettlements"] = [];
  let confirmedAt: string | undefined = undefined;
  let curMonthConfirmedDoc: any = null;

  try {
    const rawPrev = Array.isArray(cd.previousCodes) ? cd.previousCodes : [];
    const previousCodes = rawPrev.filter((c: unknown): c is string => typeof c === "string" && c.trim().length > 0);
    const partnerIds = [code, ...previousCodes].slice(0, 10);
    const psSnap = await firestore.collection("partnerSettlements").where("partnerId", "in", partnerIds).orderBy("yearMonth", "desc").limit(12).get();
    const dedupedDocs = deduplicateMonthlySettlements(psSnap.docs || [], code, previousCodes);

    monthlySettlements = dedupedDocs.map((doc: any) => {
      const d = doc.data(), ym = d.yearMonth || doc.id.split("_")[0], ca = d.confirmedAt, pa = d.paidAt;
      const isConfirmedOrPaid = d.status === "paid" || d.status === "confirmed";
      const st = (d.status === "paid" ? "paid" : d.status === "confirmed" ? "scheduled" : "review") as "paid" | "scheduled" | "review";
      const s = d.snapshot;
      let contracts = s?.contracts ?? d.contracts ?? d.contractsCount ?? 0;
      let grossAmount = s?.grossAmount ?? d.estimated ?? d.grossAmount ?? 0;
      let withholdingTax = s?.withholding ?? (s?.incomeTax != null ? s.incomeTax + (s.localIncomeTax ?? 0) : d.withholdingTax) ?? 0;
      let netAmount = s?.netPayout ?? d.hqAmount ?? d.netAmount ?? (grossAmount - withholdingTax);
      let isEstimate = !isConfirmedOrPaid;

      if (ym === currentYm) {
        if (isConfirmedOrPaid) curMonthConfirmedDoc = d;
        else if (currentProj) {
          contracts = currentProj.contracts; grossAmount = currentProj.gross;
          withholdingTax = currentProj.withholding; netAmount = currentProj.net;
          isEstimate = true;
        }
      }
      return {
        month: ym, contracts, grossAmount, withholdingTax, netAmount, status: st, estimated: grossAmount, hqAmount: netAmount,
        confirmedAt: ca?.toDate ? ca.toDate().toISOString() : ca ? String(ca) : null,
        paidAt: pa?.toDate ? pa.toDate().toISOString() : pa ? String(pa) : null,
        isEstimate,
      };
    });

    const firstDoc = dedupedDocs[0];
    if (firstDoc?.data()?.confirmedAt) {
      const c = firstDoc.data().confirmedAt;
      confirmedAt = c?.toDate ? c.toDate().toISOString() : String(c);
    }
  } catch (err) { captureServerError(err); throw err; }

  let commissionIsEstimate = true, commissionTotal = currentProj?.gross ?? 0;
  let contracts = currentProj?.contracts ?? 0, referrals = currentProj?.referrals ?? 0;

  if (curMonthConfirmedDoc) {
    commissionIsEstimate = false;
    const s = curMonthConfirmedDoc.snapshot;
    commissionTotal = s?.grossAmount ?? curMonthConfirmedDoc.grossAmount ?? curMonthConfirmedDoc.estimated ?? (currentProj?.gross ?? 0);
    contracts = s?.contracts ?? curMonthConfirmedDoc.contracts ?? curMonthConfirmedDoc.contractsCount ?? contracts;
    const ca = curMonthConfirmedDoc.confirmedAt;
    if (ca) confirmedAt = ca.toDate ? ca.toDate().toISOString() : String(ca);
  } else if (currentProj?.confirmedAt) {
    confirmedAt = currentProj.confirmedAt;
  }

  const pendingCommission = Math.round(commissionTotal * DEFAULT_COMMISSION.pendingAdvanceRate);

  let contractInfo: PartnerPortalSummary["contract"] = undefined;
  try {
    const consultSnap = await firestore.collection("consultationRequests").doc(partnerId).get();
    if (consultSnap?.exists) {
      const c = consultSnap.data()?.contract;
      contractInfo = (c && typeof c === "object") ? { status: c.status || "none", url: c.url ?? null, signedAt: c.signedAt ?? null } : { status: "none", url: null, signedAt: null };
    }
  } catch (err) {
    captureServerError(err, { stage: "partnerPortal.getSummary.contract" });
  }

  const linkLockedByContract = await isPartnerPortalLinkLocked(contractInfo?.status);
  return {
    partnerId, code, branchId: branchId || cd.branchId || "main",
    stats: { visitors: leadsCount, leads: leadsCount, contracts, referrals, commissionTotal, pendingCommission, confirmedAt, commissionIsEstimate },
    monthlySettlements,
    contract: contractInfo, linkLockedByContract,
  };
}

export type { PartnerPortalInboxItem };

export async function getPartnerPortalInbox(code: string): Promise<PartnerPortalInboxItem[]> {
  const codeSnap = await firestore.collection("referralCodes").doc(code).get();
  if (codeSnap?.exists && codeSnap.data()?.enabled === false) throw new Error("비활성화된 추천인 코드입니다.");
  const snap = await firestore.collection("consultationRequests").where("referralCode", "==", code).limit(500).get();
  return snap.docs.filter((d) => !isPartnerApplicantDoc(d.data())).map((doc) => {
    const data = doc.data();
    const rawName = decryptLeadField(data.name, false) || "고객";
    const maskedName = rawName.length > 2 ? `${rawName[0]}*${rawName.slice(-1)}` : `${rawName[0]}*`;
    const rawPhone = decryptLeadField(data.phone, false).replace(/\D/g, "") || "01000000000";
    const maskedPhone = rawPhone.length >= 10 ? `${rawPhone.slice(0, 3)}-****-${rawPhone.slice(-4)}` : "010-****-****";
    const createdAt = data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : (typeof data.createdAt === "string" ? data.createdAt : new Date().toISOString());
    return { id: hashLeadToken(doc.id).slice(0, 16), maskedName, maskedPhone, status: data.status || "new", createdAt };
  });
}
