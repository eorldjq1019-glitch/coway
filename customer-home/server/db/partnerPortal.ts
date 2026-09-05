import crypto from "crypto";
import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { ENV } from "../_core/env.js";

function resolvePartnerPortalSecret(): string {
  const secret = ENV.partnerPortalSecret;
  if (secret && secret.length >= 32) {
    return secret;
  }
  if (ENV.isProduction) {
    throw new Error("[SECURITY] PARTNER_PORTAL_SECRET (32자 이상) 환경변수가 프로덕션에 설정되어야 합니다.");
  }
  return "dev-only-partner-portal-secret-key-32b";
}

const PORTAL_SECRET = resolvePartnerPortalSecret();

export interface PartnerPortalTokenPayload {
  jti?: string;
  partnerId: string;
  branchId: string;
  code: string;
  exp: number; // Unix timestamp in seconds
}

export function generatePartnerPortalToken(
  payload: { partnerId: string; branchId: string; code: string; jti?: string },
  expiresInDays = 30
): string {
  const exp = Math.floor(Date.now() / 1000) + expiresInDays * 24 * 60 * 60;
  const data: PartnerPortalTokenPayload = {
    jti: payload.jti || crypto.randomUUID(),
    partnerId: payload.partnerId,
    branchId: payload.branchId || "main",
    code: payload.code,
    exp,
  };

  const encodedData = Buffer.from(JSON.stringify(data)).toString("base64url");
  const signature = crypto.createHmac("sha256", PORTAL_SECRET).update(encodedData).digest("base64url");
  return `${encodedData}.${signature}`;
}

export async function recordPortalToken(jti: string, meta: { partnerId: string; branchId: string; code: string; exp: number }) {
  await firestore.collection("partnerPortalTokens").doc(jti).set({ ...meta, createdAt: Timestamp.now(), revokedAt: null });
}

export async function isPortalTokenRevoked(jti: string): Promise<boolean> {
  const snap = await firestore.collection("partnerPortalTokens").doc(jti).get();
  if (!snap.exists) return false;
  return Boolean(snap.data()?.revokedAt);
}

export async function revokePortalToken(jti: string, reason?: string) {
  await firestore.collection("partnerPortalTokens").doc(jti).set({ revokedAt: Timestamp.now(), revocationReason: reason || "admin_revoked" }, { merge: true });
}

export function verifyPartnerPortalToken(token: string): PartnerPortalTokenPayload | null {
  try {
    const [encodedData, signature] = token.split(".");
    if (!encodedData || !signature) return null;
    const expectedSig = crypto.createHmac("sha256", PORTAL_SECRET).update(encodedData).digest("base64url");
    if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig))) return null;
    const payload: PartnerPortalTokenPayload = JSON.parse(Buffer.from(encodedData, "base64url").toString("utf8"));
    if (Date.now() / 1000 > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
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
  }>;
}

import type { PartnerPortalInboxItem } from "../../shared/partnerPortalTypes.js";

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
  try {
    const setSnap = await firestore.collection("settlements").limit(12).get();
    monthlySettlements = setSnap.docs.map((doc) => {
      const d = doc.data();
      return {
        month: doc.id,
        contracts: d.totalContracts || 0,
        grossAmount: d.grossAmount || 0,
        withholdingTax: d.withholdingTax || 0,
        netAmount: d.netAmount || 0,
        status: (d.status === "paid" ? "paid" : d.status === "confirmed" ? "scheduled" : "review") as "paid" | "scheduled" | "review",
      };
    });
  } catch {
    monthlySettlements = [];
  }

  let confirmedAt: string | undefined = undefined;
  try {
    const now = new Date();
    const currentYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const psSnap = await firestore.collection("partnerSettlements").doc(`${currentYm}_${partnerId}`).get();
    if (psSnap.exists && psSnap.data()?.confirmedAt) {
      const c = psSnap.data()?.confirmedAt;
      confirmedAt = c?.toDate ? c.toDate().toISOString() : String(c);
    } else {
      const sSnap = await firestore.collection("settlements").doc(currentYm).get();
      if (sSnap.exists && sSnap.data()?.status === "confirmed" && sSnap.data()?.confirmedAt) {
        const c = sSnap.data()?.confirmedAt;
        confirmedAt = c?.toDate ? c.toDate().toISOString() : String(c);
      }
    }
  } catch {
    confirmedAt = undefined;
  }

  const commissionPerUnit = 50000;
  const commissionTotal = contractsCount * commissionPerUnit;

  return {
    partnerId,
    code,
    branchId,
    stats: {
      visitors: leadsCount,
      leads: leadsCount,
      contracts: contractsCount,
      commissionTotal,
      pendingCommission: Math.round(commissionTotal * 0.3),
      confirmedAt,
    },
    monthlySettlements,
  };
}

export type { PartnerPortalInboxItem };

export async function getPartnerPortalInbox(code: string): Promise<PartnerPortalInboxItem[]> {
  const snap = await firestore
    .collection("consultationRequests")
    .where("referralCode", "==", code)
    .limit(50)
    .get();

  return snap.docs.map((doc) => {
    const data = doc.data();
    const rawName = String(data.name || "고객");
    const maskedName = rawName.length > 2
      ? `${rawName[0]}*${rawName.slice(-1)}`
      : `${rawName[0]}*`;

    const rawPhone = String(data.phone || "01000000000").replace(/\D/g, "");
    const maskedPhone = rawPhone.length >= 10
      ? `${rawPhone.slice(0, 3)}-****-${rawPhone.slice(-4)}`
      : "010-****-****";

    return {
      id: doc.id,
      maskedName,
      maskedPhone,
      status: data.status || "new",
      createdAt: data.createdAt?.toDate
        ? data.createdAt.toDate().toISOString()
        : (typeof data.createdAt === "string" ? data.createdAt : new Date().toISOString()),
    };
  });
}

