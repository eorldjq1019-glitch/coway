import crypto from "crypto";
import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { ENV } from "../_core/env.js";
import { captureServerError } from "../_core/monitoring.js";
import { getCommissionTiers } from "./partnerSettings.js";
import { DEFAULT_COMMISSION } from "../../shared/commissionDefaults.js";
import { computeReferralPayout } from "./partnerSettlementExport.js";
import type { PartnerPortalInboxItem } from "../../shared/partnerPortalTypes.js";

function resolvePartnerPortalSecret(): string {
  const secret = ENV.partnerPortalSecret;
  if (secret && secret.length >= 32) return secret;
  if (ENV.isProduction) throw new Error("[SECURITY] PARTNER_PORTAL_SECRET (32자 이상) 환경변수가 프로덕션에 설정되어야 합니다.");
  return "dev-only-partner-portal-secret-key-32b";
}

const PORTAL_SECRET = resolvePartnerPortalSecret();

export interface PartnerPortalTokenPayload {
  jti?: string;
  partnerId: string;
  branchId: string;
  code: string;
  exp: number;
}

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
    partnerId: meta.partnerId,
    branchId: meta.branchId || "main",
    code: meta.code || "",
    exp: meta.exp,
    createdAt: Timestamp.now(),
    revokedAt: null,
  });
}

export async function isPortalTokenRevoked(jti: string): Promise<boolean> {
  const snap = await firestore.collection("partnerPortalTokens").doc(jti).get();
  return snap.exists && Boolean(snap.data()?.revokedAt);
}

export async function revokePortalToken(jti: string, reason?: string) {
  await firestore.collection("partnerPortalTokens").doc(jti).set(
    { revokedAt: Timestamp.now(), revocationReason: reason || "admin_revoked" },
    { merge: true }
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
  const pSnap = await firestore.collection("partners").doc(id).get();
  if (pSnap.exists) return (pSnap.data() as any)?.branchId || "main";
  const uSnap = await firestore.collection("users").doc(id).get();
  if (uSnap.exists) return (uSnap.data() as any)?.branchId || "main";
  return null;
}

export interface PartnerPortalSummary {
  partnerId: string;
  code: string;
  branchId: string;
  stats: {
    visitors: number;
    leads: number;
    contracts: number;
    commissionTotal: number;
    pendingCommission: number;
    confirmedAt?: string;
  };
  monthlySettlements: Array<{
    month: string;
    contracts: number;
    grossAmount: number;
    withholdingTax: number;
    netAmount: number;
    status: "paid" | "scheduled" | "review";
    estimated?: number;
    hqAmount?: number;
    confirmedAt?: string | null;
    paidAt?: string | null;
  }>;
}

export async function getPartnerPortalSummary(
  partnerId: string,
  code: string,
  branchId = "main"
): Promise<PartnerPortalSummary> {
  const snap = await firestore.collection("consultationRequests").where("referralCode", "==", code).limit(500).get();
  const leadsCount = snap.size;
  let contractsCount = 0;
  snap.docs.forEach((d) => {
    const st = d.data().status;
    if (st === "contract" || st === "installed" || st === "completed") contractsCount++;
  });

  let monthlySettlements: PartnerPortalSummary["monthlySettlements"] = [];
  let confirmedAt: string | undefined = undefined;
  try {
    let col: any = firestore.collection("partnerSettlements");
    if (typeof col?.where !== "function") col = firestore.collection("settlements");
    let query: any = col;
    if (typeof query?.where === "function") query = query.where("partnerId", "==", partnerId);
    if (typeof query?.orderBy === "function") query = query.orderBy("yearMonth", "desc");
    if (typeof query?.limit === "function") query = query.limit(12);
    const psSnap = await query.get();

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

  const tiers = await getCommissionTiers();
  const sortedTiers = [...tiers].sort((a, b) => (b.minLeads ?? 0) - (a.minLeads ?? 0));
  const matchedTier = sortedTiers.find((t) => contractsCount >= (t.minLeads ?? 0)) ?? sortedTiers[sortedTiers.length - 1];
  const commissionPerUnit = (matchedTier as { perUnitKrw?: number } | undefined)?.perUnitKrw ?? DEFAULT_COMMISSION.perUnitKrw;

  const payout = computeReferralPayout(contractsCount, commissionPerUnit);
  const commissionTotal = payout.grossAmount;
  const pendingCommission = Math.round(commissionTotal * DEFAULT_COMMISSION.pendingAdvanceRate);

  return {
    partnerId, code, branchId, stats: { visitors: leadsCount, leads: leadsCount, contracts: contractsCount, commissionTotal, pendingCommission, confirmedAt },
    monthlySettlements,
  };
}

export type { PartnerPortalInboxItem };

export async function getPartnerPortalInbox(code: string): Promise<PartnerPortalInboxItem[]> {
  const snap = await firestore.collection("consultationRequests").where("referralCode", "==", code).limit(500).get();
  return snap.docs.map((doc) => {
    const data = doc.data();
    const rawName = String(data.name || "고객");
    const maskedName = rawName.length > 2 ? `${rawName[0]}*${rawName.slice(-1)}` : `${rawName[0]}*`;
    const rawPhone = String(data.phone || "01000000000").replace(/\D/g, "");
    const maskedPhone = rawPhone.length >= 10 ? `${rawPhone.slice(0, 3)}-****-${rawPhone.slice(-4)}` : "010-****-****";
    const createdAt = data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : (typeof data.createdAt === "string" ? data.createdAt : new Date().toISOString());
    return { id: doc.id, maskedName, maskedPhone, status: data.status || "new", createdAt };
  });
}

