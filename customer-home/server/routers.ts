import { systemRouter } from "./_core/systemRouter.js";
import { router } from "./_core/trpc.js";
import { adminRouter } from "./routers/admin.js";
import { adminAssetsRouter } from "./routers/adminAssets.js";
import { adminOpsRouter } from "./routers/adminOps.js";
import { consultationsRouter } from "./routers/consultations.js";
import { authRouter } from "./routers/misc.js";
import { analyticsRouter } from "./routers/analytics.js";
import { crmActivitiesRouter } from "./routers/crmActivitiesRouter.js";
import { crmDispatcherRouter } from "./routers/crmDispatcherRouter.js";
import { partnerAdminRouter } from "./routers/partnerAdmin.js";
import { productsRouter } from "./routers/products.js";
import { sharePlanRouter } from "./routers/sharePlan.js";
import { attendanceRouter } from "./routers/attendance.js";
import { consultationLocksRouter } from "./routers/consultationLocks.js";
import { systemConfigsRouter } from "./routers/systemConfigs.js";
import { consultationPortalRouter } from "./routers/consultationPortal.js";
import { featureFlagsRouter } from "./routers/featureFlagsRouter.js";
import { llmOpsRouter } from "./routers/llmOps.js";
import { auditLogsRouter } from "./routers/auditLogsRouter.js";
import { partnerPortalRouter } from "./routers/partnerPortal.js";
import { partnerPortalReissueRouter } from "./routers/partnerPortalReissue.js";
import { leadInboxRouter } from "./routers/leadInbox.js";
import { leadTimelineRouter } from "./routers/leadTimeline.js";
import { adminOpsMetricsRouter } from "./routers/adminOpsMetrics.js";
import { leadSearchRouter } from "./routers/leadSearch.js";
import { leadReportsRouter } from "./routers/leadReports.js";
import { appointmentsRouter } from "./routers/appointments.js";
import { partnerSettlementRouter } from "./routers/partnerSettlementRouter.js";
import { rewardSettlementRouter } from "./routers/rewardSettlementRouter.js";
import { rewardRouter } from "./routers/rewardRouter.js";
import { partnerCampaignRouter } from "./routers/partnerCampaignRouter.js";
import { partnerReviewRouter } from "./routers/partnerReviewRouter.js";
import { pricingRulesRouter } from "./routers/pricingRules.js";
import { pricingRollbackRouter } from "./routers/pricingRollback.js";
import { adminQuotesRouter } from "./routers/adminQuotes.js";
import { portalMessagesRouter } from "./routers/portalMessages.js";
import { intakeRouter } from "./routers/intake.js";
import { legalRouter } from "./routers/legal.js";
import { growthRulesRouter } from "./routers/growthRules.js";
import { sceneAnchorsRouter } from "./routers/sceneAnchors.js";
import { securityMfaRouter } from "./routers/securityMfa.js";
import { authLocksRouter } from "./routers/authLocks.js";
import { agentIntakeRouter } from "./routers/agentIntake.js";
import { consultationsExportRouter } from "./routers/consultationsExport.js";
import { hqReportExportRouter } from "./routers/hqReportExport.js";
import { marketingConsentsRouter } from "./routers/marketingConsents.js";
import { operationsRouter } from "./routers/operations.js";
import { smsSendRouter } from "./routers/smsSend.js";
import { storeRouter } from "./routers/storeRouter.js";
import { storeAdminRouter } from "./routers/storeAdminRouter.js";
import { homeVideoRouter } from "./routers/homeVideo.js";
import { seoAdminRouter } from "./routers/seoAdmin.js";
import { officialPriceAdminRouter } from "./routers/officialPriceAdmin.js";
import { capacityRouter } from "./routers/capacity.js";
import { homeLayoutRouter } from "./routers/homeLayout.js";
import { opsDashboardRouter } from "./routers/opsDashboard.js";
import { leadJunkRouter } from "./routers/leadJunk.js";
import { partnerWithdrawRouter } from "./routers/partnerWithdraw.js";
import { overviewRouter } from "./routers/overview.js";
import { settlementPolicyRouter } from "./routers/settlementPolicyRouter.js";
import { settlementExportRouter } from "./routers/settlementExportRouter.js";
import { promoLinkRouter } from "./routers/promoLinkRouter.js";
import { roleMenuPermsRouter } from "./routers/roleMenuPermsRouter.js";
import { partnerBankApprovalRouter } from "./routers/partnerBankApprovalRouter.js";

export const appRouter = router({
  partnerBankApproval: partnerBankApprovalRouter,
  promoLink: promoLinkRouter,
  opsDashboard: opsDashboardRouter,
  capacity: capacityRouter,
  smsSend: smsSendRouter,
  marketingConsents: marketingConsentsRouter,
  hqReportExport: hqReportExportRouter,
  consultationsExport: consultationsExportRouter,
  agentIntake: agentIntakeRouter,
  securityMfa: securityMfaRouter,
  authLocks: authLocksRouter,
  system: systemRouter,
  products: productsRouter,
  auth: authRouter,
  analytics: analyticsRouter,
  consultations: consultationsRouter,
  consultationPortal: consultationPortalRouter,
  crmActivities: crmActivitiesRouter,
  crmDispatcher: crmDispatcherRouter,
  adminOps: adminOpsRouter,
  consultationLocks: consultationLocksRouter,
  adminAssets: adminAssetsRouter,
  sharePlan: sharePlanRouter,
  admin: adminRouter,
  systemConfigs: systemConfigsRouter,
  partnerAdmin: partnerAdminRouter,
  attendance: attendanceRouter,
  featureFlags: featureFlagsRouter,
  llmOps: llmOpsRouter,
  auditLogs: auditLogsRouter,
  partnerPortal: partnerPortalRouter,
  partnerPortalReissue: partnerPortalReissueRouter,
  leadInbox: leadInboxRouter,
  leadTimeline: leadTimelineRouter,
  adminOpsMetrics: adminOpsMetricsRouter,
  leadSearch: leadSearchRouter,
  leadReports: leadReportsRouter,
  appointments: appointmentsRouter,
  partnerSettlement: partnerSettlementRouter,
  rewardSettlement: rewardSettlementRouter,
  reward: rewardRouter,
  partnerCampaign: partnerCampaignRouter,
  partnerReview: partnerReviewRouter,
  pricingRules: pricingRulesRouter,
  pricingRollback: pricingRollbackRouter,
  adminQuotes: adminQuotesRouter,
  portalMessages: portalMessagesRouter,
  intake: intakeRouter,
  legal: legalRouter,
  growthRules: growthRulesRouter,
  sceneAnchors: sceneAnchorsRouter,
  operations: operationsRouter,
  store: storeRouter,
  storeAdmin: storeAdminRouter,
  homeVideo: homeVideoRouter,
  seoAdmin: seoAdminRouter,
  officialPriceAdmin: officialPriceAdminRouter,
  homeLayout: homeLayoutRouter,
  leadJunk: leadJunkRouter,
  partnerWithdraw: partnerWithdrawRouter,
  overview: overviewRouter,
  settlementPolicy: settlementPolicyRouter,
  settlementExport: settlementExportRouter,
  roleMenuPerms: roleMenuPermsRouter,
});

export type AppRouter = typeof appRouter;
