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
import { plannerMboRouter } from "./routers/plannerMboRouter.js";
import { inventoryScmRouter } from "./routers/inventoryScmRouter.js";
import { llmOpsRouter } from "./routers/llmOps.js";
import { auditLogsRouter } from "./routers/auditLogsRouter.js";
import { partnerPortalRouter } from "./routers/partnerPortal.js";
import { leadInboxRouter } from "./routers/leadInbox.js";
import { leadTimelineRouter } from "./routers/leadTimeline.js";
import { adminOpsMetricsRouter } from "./routers/adminOpsMetrics.js";
import { leadSearchRouter } from "./routers/leadSearch.js";
import { leadReportsRouter } from "./routers/leadReports.js";
import { appointmentsRouter } from "./routers/appointments.js";
import { partnerSettlementRouter } from "./routers/partnerSettlementRouter.js";
import { partnerCampaignRouter } from "./routers/partnerCampaignRouter.js";
import { partnerReviewRouter } from "./routers/partnerReviewRouter.js";
import { pricingRulesRouter } from "./routers/pricingRules.js";
import { adminQuotesRouter } from "./routers/adminQuotes.js";
import { portalMessagesRouter } from "./routers/portalMessages.js";
import { intakeRouter } from "./routers/intake.js";
import { legalRouter } from "./routers/legal.js";
import { sceneAnchorsRouter } from "./routers/sceneAnchors.js";
import { securityMfaRouter } from "./routers/securityMfa.js";
import { agentIntakeRouter } from "./routers/agentIntake.js";
import { consultationsExportRouter } from "./routers/consultationsExport.js";
import { hqReportExportRouter } from "./routers/hqReportExport.js";
import { marketingConsentsRouter } from "./routers/marketingConsents.js";
import { operationsRouter } from "./routers/operations.js";
import { systemConfigRouter } from "./routers/systemConfig.js";

export const appRouter = router({
  marketingConsents: marketingConsentsRouter,
  hqReportExport: hqReportExportRouter,
  consultationsExport: consultationsExportRouter,
  agentIntake: agentIntakeRouter,
  securityMfa: securityMfaRouter,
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
  plannerMbo: plannerMboRouter,
  inventoryScm: inventoryScmRouter,
  llmOps: llmOpsRouter,
  auditLogs: auditLogsRouter,
  partnerPortal: partnerPortalRouter,
  leadInbox: leadInboxRouter,
  leadTimeline: leadTimelineRouter,
  adminOpsMetrics: adminOpsMetricsRouter,
  leadSearch: leadSearchRouter,
  leadReports: leadReportsRouter,
  appointments: appointmentsRouter,
  partnerSettlement: partnerSettlementRouter,
  partnerCampaign: partnerCampaignRouter,
  partnerReview: partnerReviewRouter,
  pricingRules: pricingRulesRouter,
  adminQuotes: adminQuotesRouter,
  portalMessages: portalMessagesRouter,
  intake: intakeRouter,
  legal: legalRouter,
  sceneAnchors: sceneAnchorsRouter,
  operations: operationsRouter,
  systemConfig: systemConfigRouter,
});

export type AppRouter = typeof appRouter;
