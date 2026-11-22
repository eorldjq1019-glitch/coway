import { TRPCError } from "@trpc/server";
import { listFeatureFlagsWithState } from "../db/featureFlags.js";

// FLAGGATE1: partner_recruiting 을 끄면 관리자 쪽 파트너 화면 9개가 부르는 프로시저를 막는다.
// 공용(대시보드·수신함·고객·가격 규칙도 부름)·포털(파트너 본인·공개)은 PARTNER_FLAG_EXEMPT 로 뺀다.
// 파트너 라우터에 프로시저를 새로 만들면 아래 둘 중 한 곳에 넣어야 partnerFlagGate.test.ts 2번이 통과한다.
export const PARTNER_FLAG_ROUTERS = ["partnerAdmin", "partnerReview", "partnerBankApproval", "partnerSettlement", "rewardSettlement", "promoLink", "partnerCampaign", "partnerWithdraw", "settlementExport", "partnerPortal", "partnerPortalReissue", "reward"] as const;

export const PARTNER_FLAG_PROCEDURES: ReadonlySet<string> = new Set([
  "partnerAdmin.staffUsers", "partnerAdmin.leadDetail", "partnerAdmin.updateLead", "partnerAdmin.addLeadNote", "partnerAdmin.approvePartner", "partnerAdmin.rejectPartner",
  "partnerAdmin.bankAccountView", "partnerAdmin.revealBankAccount", "partnerAdmin.contractView", "partnerAdmin.setContract", "partnerAdmin.partnerDocsView", "partnerAdmin.reviewPartnerDoc",
  "partnerAdmin.activePortalTokens", "partnerAdmin.revokePortalToken", "partnerAdmin.markPortalLinkSent",
  "partnerAdmin.referralCodes", "partnerAdmin.createReferralCode", "partnerAdmin.changeReferralCode", "partnerAdmin.referralPerformance", "partnerAdmin.setReferralCodeEnabled", "partnerAdmin.exportSettlementCsv",
  "partnerAdmin.templates", "partnerAdmin.upsertTemplate", "partnerAdmin.messageQueue", "partnerAdmin.updateMessageJob",
  "partnerAdmin.analytics", "partnerAdmin.notifications", "partnerAdmin.readNotification", "partnerAdmin.advancedAnalytics", "partnerAdmin.leads", "partnerAdmin.dashboardSummary", "partnerAdmin.dashboardSeries",
  "partnerAdmin.campaigns", "partnerAdmin.upsertCampaign", "partnerAdmin.setCampaignEnabled", "partnerAdmin.content", "partnerAdmin.upsertContent",
  "partnerAdmin.updateSettings", "partnerAdmin.landingTexts", "partnerAdmin.updateLandingTexts",
  "partnerAdmin.heroSlides", "partnerAdmin.upsertHeroSlide", "partnerAdmin.deleteHeroSlide", "partnerAdmin.careerCards", "partnerAdmin.upsertCareerCard", "partnerAdmin.deleteCareerCard", "partnerAdmin.uploadImage",
  "partnerAdmin.createSurvey", "partnerAdmin.settlementSummary",
  "partnerPortal.issueToken",
  "partnerReview.submitReview", "partnerReview.complianceFlags", "partnerReview.resolveFlag", "partnerReview.getReview",
  "partnerBankApproval.approve", "partnerBankApproval.reject", "partnerBankApproval.confirmLegacy",
  "partnerSettlement.listForMonth", "partnerSettlement.close", "partnerSettlement.confirm", "partnerSettlement.markPaid", "partnerSettlement.listDisputes", "partnerSettlement.resolveDispute",
  "partnerSettlement.commissionTable", "partnerSettlement.updateCommissionTable", "partnerSettlement.matchHq", "partnerSettlement.confirmHq", "partnerSettlement.hqReconciliation",
  "partnerSettlement.updatePartnerCowaySellerCode", "partnerSettlement.getMonthly", "partnerSettlement.tiers", "partnerSettlement.updateTiers", "partnerSettlement.listHq",
  "rewardSettlement.setPartnerPaid", "rewardSettlement.cancelConfirmed", "rewardSettlement.partnerHistory", "rewardSettlement.listAdjustments", "rewardSettlement.resolveAdjustment", "rewardSettlement.monthSummary",
  "reward.listPending",
  "promoLink.create", "promoLink.list", "promoLink.counts",
  "partnerCampaign.leaderboard", "partnerCampaign.list", "partnerCampaign.conversions", "partnerCampaign.create",
  "partnerWithdraw.withdraw",
  "settlementExport.exportRange",
]);

export const PARTNER_FLAG_EXEMPT: readonly string[] = [
  // 공용: 파트너 화면 밖에서도 부른다
  "partnerAdmin.searchPartners", "partnerAdmin.saveCommission", "partnerAdmin.settings",
  "reward.request", "reward.getForLead", "reward.reject", "reward.cancel", "reward.approve",
  // 포털·공개: 파트너 본인·고객 쪽
  "partnerAdmin.getCampaign",
  "partnerPortal.summary", "partnerPortal.inbox", "partnerPortal.reviewStatus", "partnerPortal.uploadDoc", "partnerPortal.docs", "partnerPortal.getBankAccount", "partnerPortal.saveBankAccount", "partnerPortal.myProfile", "partnerPortal.myReferralCode",
  "partnerPortalReissue.request",
];

export const PARTNER_FLAG_OFF_MSG = "개발자 화면에서 꺼진 기능입니다(파트너 모집). 켜려면 개발자에게 요청하세요.";

export const PARTNER_FLAG_TIMEOUT_MS = 1000;

export async function enforcePartnerFlag(path: string): Promise<void> {
  if (!PARTNER_FLAG_PROCEDURES.has(path)) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), PARTNER_FLAG_TIMEOUT_MS); });
  const result = await Promise.race([listFeatureFlagsWithState(), timeout]).finally(() => { if (timer) clearTimeout(timer); });
  // ponytail: 조회 실패·1초 초과는 Fail-Open(maintenanceGate.ts 와 같은 상한). 끄는 게 보안 목적이 되면 FAIL_CLOSED 로.
  if (!result || result.state === "failed") return;
  const flag = result.flags.find((f) => f.key === "partner_recruiting");
  if (flag && !flag.isEnabled) throw new TRPCError({ code: "FORBIDDEN", message: PARTNER_FLAG_OFF_MSG });
}
