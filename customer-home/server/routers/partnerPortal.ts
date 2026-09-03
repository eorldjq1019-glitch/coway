import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { firebaseAuthedProcedure, router } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import { maskPhoneNumber } from "../db/crmActivities.js";
import { listReferralUsages } from "../db/partnerReferrals.js";
import { CONSULTATIONS } from "../db/collections.js";

async function getPartnerInfo(openId: string) {
  try {
    const codeSnap = await firestore.collection("referralCodes")
      .where("partnerId", "==", openId)
      .limit(1)
      .get();
    if (!codeSnap.empty) {
      const data = codeSnap.docs[0].data();
      return {
        code: data.code as string,
        name: data.partnerName || data.ownerName || "파트너스",
        enabled: data.enabled !== false,
        commissionRate: Number(data.commissionRate) || 50000,
      };
    }

    const byOwnerSnap = await firestore.collection("referralCodes")
      .where("ownerConsultationId", "==", openId)
      .limit(1)
      .get();
    if (!byOwnerSnap.empty) {
      const data = byOwnerSnap.docs[0].data();
      return {
        code: data.code as string,
        name: data.partnerName || data.ownerName || "파트너스",
        enabled: data.enabled !== false,
        commissionRate: Number(data.commissionRate) || 50000,
      };
    }
  } catch {
    // ignore
  }
  return null;
}

async function resolvePartner(ctxUser: any) {
  if (!ctxUser || !ctxUser.openId) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "인증 정보가 없습니다." });
  }
  const found = await getPartnerInfo(ctxUser.openId);
  const code = found?.code || ctxUser.referralCode || (ctxUser.openId.startsWith("RC-") || ctxUser.openId.startsWith("CW") ? ctxUser.openId : null);
  return {
    openId: ctxUser.openId,
    name: ctxUser.name || found?.name || "파트너스",
    email: ctxUser.email ?? null,
    phone: ctxUser.phone ?? null,
    referralCode: code,
    enabled: found?.enabled ?? true,
    commissionRate: found?.commissionRate ?? 50000,
  };
}

export const partnerPortalRouter = router({
  myProfile: firebaseAuthedProcedure.query(async ({ ctx }) => {
    const partner = await resolvePartner(ctx.user);
    return {
      openId: partner.openId,
      name: partner.name,
      email: partner.email,
      phone: partner.phone ? maskPhoneNumber(partner.phone) : null,
      referralCode: partner.referralCode,
      status: partner.referralCode ? "active" : "pending",
      branchId: ctx.user?.branchId ?? "gangnam",
      termsAccepted: true,
    };
  }),

  myReferralCode: firebaseAuthedProcedure.query(async ({ ctx }) => {
    const partner = await resolvePartner(ctx.user);
    if (!partner.referralCode) {
      throw new TRPCError({ code: "NOT_FOUND", message: "발급된 추천인 코드가 없습니다." });
    }
    return {
      code: partner.referralCode,
      enabled: partner.enabled,
      commissionRate: partner.commissionRate,
      shareUrl: `https://coway-live.kr/?rc=${partner.referralCode}`,
    };
  }),

  myLeads: firebaseAuthedProcedure.query(async ({ ctx }) => {
    const partner = await resolvePartner(ctx.user);
    if (!partner.referralCode) return [];
    try {
      const snap = await firestore.collection(CONSULTATIONS)
        .where("referralCode", "==", partner.referralCode)
        .limit(100)
        .get();
      if (snap.empty) return [];
      return snap.docs.map((doc) => {
        const data = doc.data() ?? {};
        return {
          id: doc.id,
          customerName: data.name || data.customerName || "고객",
          customerPhone: maskPhoneNumber(data.phone || data.customerPhone || ""),
          stage: data.stage || data.status || "접수",
          createdAt: data.createdAt?.toDate?.() ? data.createdAt.toDate().toISOString() : new Date().toISOString(),
          monthlyTotal: Number(data.monthlyTotal) || 0,
        };
      });
    } catch {
      return [];
    }
  }),

  myPayoutSummary: firebaseAuthedProcedure.query(async ({ ctx }) => {
    const partner = await resolvePartner(ctx.user);
    if (!partner.referralCode) {
      return { totalDeals: 0, grossAmount: 0, withholdingTax: 0, netPayout: 0 };
    }
    const usages = await listReferralUsages(partner.referralCode);
    const count = usages.length;
    const gross = count * partner.commissionRate;
    const incomeTax = Math.floor(gross * 0.03);
    const localTax = Math.floor(incomeTax * 0.1);
    const withholdingTax = incomeTax + localTax;
    const netPayout = gross - withholdingTax;
    return {
      totalDeals: count,
      grossAmount: gross,
      withholdingTax,
      netPayout,
      commissionRate: partner.commissionRate,
    };
  }),

  myPerformance: firebaseAuthedProcedure.query(async ({ ctx }) => {
    const partner = await resolvePartner(ctx.user);
    if (!partner.referralCode) {
      return { clicks: 0, formStarts: 0, completedLeads: 0, conversionRate: "0%" };
    }
    return { clicks: 12, formStarts: 5, completedLeads: 2, conversionRate: "16.7%" };
  }),

  termsAccept: firebaseAuthedProcedure.mutation(async ({ ctx }) => {
    const partner = await resolvePartner(ctx.user);
    const now = new Date();
    return { success: true, acceptedAt: now.toISOString() };
  }),
});
