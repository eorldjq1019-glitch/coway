# G2a-3 — 프로시저 등급 분류 표 (Tier Re-mapping Table)

- 생성 일시: 2026-09-03
- 대상 라우터: `adminOps`, `partnerAdmin`, `products`, `adminAssets`, `systemConfigs`, `misc(analytics)`, `consultationLocks`
- 총 프로시저 수: 104개
- 최종 등급 분류 요약:
  - **agent**: 14개 (agent 권한 페이지에서 사용) -> `firebaseAgentProcedure` 적용
  - **president**: 9개 (president 권한 전용 페이지에서 사용) -> `presidentProcedure` 적용
  - **developer**: 0개 (developer 권한 전용 페이지에서 사용) -> `developerProcedure` 적용
  - **manager**: 81개 (manager 페이지 사용 또는 미사용) -> `firebaseAdminProcedure`(manager) 유지

---

## 프로시저 권한 등급 표

| router.proc | 이전 프로시저 종류 | 최종 등급 | 근거 페이지(minRole) |
|---|---|---|---|
| `adminOps.consultationRequests` | `firebaseAdminProcedure` | **agent** | AdminCustomers(agent), AdminDashboard(agent) |
| `adminOps.consultationActivities` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.customerNotificationJobs` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.unmaskConsultationPhone` | `firebaseAdminProcedure` | **agent** | AdminCustomers(agent) |
| `adminOps.updateConsultationRequest` | `firebaseAdminProcedure` | **agent** | AdminCustomers(agent) |
| `adminOps.addConsultationActivity` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.createCustomerNotification` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.updateCustomerNotification` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.installationAssessments` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.createInstallationAssessment` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.updateInstallationAssessment` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.consultationQuotes` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.createConsultationQuote` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.updateConsultationQuote` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.privacyRequests` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.updatePrivacyRequest` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.promotionRules` | `firebaseAdminProcedure` | **manager** | AdminGrowthStudio(manager) |
| `adminOps.createPromotionRule` | `firebaseAdminProcedure` | **manager** | AdminGrowthStudio(manager) |
| `adminOps.updatePromotionRule` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.adminCompatibilityRules` | `firebaseAdminProcedure` | **manager** | AdminGrowthStudio(manager) |
| `adminOps.createCompatibilityRule` | `firebaseAdminProcedure` | **manager** | AdminGrowthStudio(manager) |
| `adminOps.updateCompatibilityRule` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.conversionExperiments` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.conversionFunnel` | `firebaseAdminProcedure` | **manager** | AdminGrowthStudio(manager) |
| `adminOps.createConversionExperiment` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.updateConversionExperiment` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.qualityReviews` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.createQualityReview` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.organizationUnits` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.createOrganizationUnit` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.businessAccounts` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.createBusinessAccount` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.contractHandoffs` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.createContractHandoff` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.updateContractHandoff` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.integrationSyncJobs` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.createIntegrationSyncJob` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.updateIntegrationSyncJob` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.operationalIncidents` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.createOperationalIncident` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.updateOperationalIncident` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.recoveryDrills` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.createRecoveryDrill` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.updateRecoveryDrill` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.saveSceneOrder` | `firebaseAdminProcedure` | **manager** | AdminSceneEditor(manager) |
| `adminOps.scheduledPublications` | `firebaseAdminProcedure` | **manager** | AdminOperationsMonitor(manager) |
| `adminOps.scheduledRuns` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.cancelScheduledPublication` | `firebaseAdminProcedure` | **manager** | AdminOperationsMonitor(manager) |
| `adminOps.reschedulePublication` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.retryScheduledPublication` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.tagUsage` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.publicationVersions` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.requestReview` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.approveVersion` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.rollbackVersion` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.notifications` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.readNotification` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `adminOps.operationNotes` | `firebaseAdminProcedure` | **manager** | AdminOperationsMonitor(manager) |
| `adminOps.addOperationNote` | `firebaseAdminProcedure` | **manager** | AdminOperationsMonitor(manager) |
| `adminOps.acknowledgeOperationNote` | `firebaseAdminProcedure` | **manager** | AdminOperationsMonitor(manager) |
| `adminOps.schedulePublication` | `firebaseAdminProcedure` | **manager** | AdminSceneEditor(manager) |
| `adminOps.tags` | `firebaseAdminProcedure` | **manager** | AdminSceneEditor(manager), AdminOperationsMonitor(manager), AdminTagManager(manager) |
| `adminOps.createTag` | `firebaseAdminProcedure` | **manager** | AdminTagManager(manager) |
| `adminOps.updateTag` | `firebaseAdminProcedure` | **manager** | AdminTagManager(manager) |
| `partnerAdmin.leads` | `firebaseAdminProcedure` | **agent** | AdminDashboard(agent), AdminPartnerLeads(agent), AdminPartnerCampaigns(manager) |
| `partnerAdmin.staffUsers` | `firebaseAdminProcedure` | **agent** | AdminPartnerLeads(agent) |
| `partnerAdmin.leadDetail` | `firebaseAdminProcedure` | **agent** | AdminPartnerLeads(agent) |
| `partnerAdmin.updateLead` | `firebaseAdminProcedure` | **agent** | AdminPartnerLeads(agent) |
| `partnerAdmin.addLeadNote` | `firebaseAdminProcedure` | **agent** | AdminPartnerLeads(agent) |
| `partnerAdmin.createSurvey` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `partnerAdmin.referralCodes` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `partnerAdmin.referralPerformance` | `firebaseAdminProcedure` | **agent** | AdminReferralPerformance(agent) |
| `partnerAdmin.templates` | `firebaseAdminProcedure` | **manager** | AdminPartnerMessages(manager) |
| `partnerAdmin.upsertTemplate` | `firebaseAdminProcedure` | **manager** | AdminPartnerMessages(manager) |
| `partnerAdmin.messageQueue` | `firebaseAdminProcedure` | **manager** | AdminPartnerMessages(manager) |
| `partnerAdmin.updateMessageJob` | `firebaseAdminProcedure` | **manager** | AdminPartnerMessages(manager) |
| `partnerAdmin.analytics` | `firebaseAdminProcedure` | **manager** | AdminPartnerAnalytics(manager) |
| `partnerAdmin.advancedAnalytics` | `firebaseAdminProcedure` | **manager** | AdminPartnerCampaigns(manager) |
| `partnerAdmin.notifications` | `firebaseAdminProcedure` | **manager** | AdminPartnerAnalytics(manager) |
| `partnerAdmin.readNotification` | `firebaseAdminProcedure` | **manager** | AdminPartnerAnalytics(manager) |
| `partnerAdmin.settings` | `firebaseAdminProcedure` | **president** | AdminPartnerSiteSettings(president) |
| `partnerAdmin.updateSettings` | `firebaseAdminProcedure` | **president** | AdminPartnerSiteSettings(president) |
| `partnerAdmin.content` | `firebaseAdminProcedure` | **manager** | AdminPartnerContent(manager) |
| `partnerAdmin.upsertContent` | `firebaseAdminProcedure` | **manager** | AdminPartnerContent(manager) |
| `partnerAdmin.campaigns` | `firebaseAdminProcedure` | **manager** | AdminPartnerCampaigns(manager) |
| `partnerAdmin.upsertCampaign` | `firebaseAdminProcedure` | **manager** | AdminPartnerCampaigns(manager) |
| `partnerAdmin.heroSlides` | `firebaseAdminProcedure` | **president** | AdminPartnerFrontend(president) |
| `partnerAdmin.upsertHeroSlide` | `firebaseAdminProcedure` | **president** | AdminPartnerFrontend(president) |
| `partnerAdmin.deleteHeroSlide` | `firebaseAdminProcedure` | **president** | AdminPartnerFrontend(president) |
| `partnerAdmin.careerCards` | `firebaseAdminProcedure` | **president** | AdminPartnerFrontend(president) |
| `partnerAdmin.upsertCareerCard` | `firebaseAdminProcedure` | **president** | AdminPartnerFrontend(president) |
| `partnerAdmin.deleteCareerCard` | `firebaseAdminProcedure` | **president** | AdminPartnerFrontend(president) |
| `partnerAdmin.uploadImage` | `firebaseAdminProcedure` | **president** | AdminPartnerFrontend(president) |
| `partnerAdmin.exportSettlementCsv` | `firebaseAdminProcedure` | **agent** | AdminReferralPerformance(agent) |
| `products.adminList` | `firebaseAdminProcedure` | **agent** | AdminCustomers(agent), AdminDashboard(agent), AdminOperationsMonitor(manager), AdminSceneEditor(manager), AdminGrowthStudio(manager), AdminProductCatalog(manager), AdminTagManager(manager) |
| `products.upsert` | `firebaseAdminProcedure` | **manager** | AdminProductCatalog(manager), AdminSceneEditor(manager) |
| `products.delete` | `firebaseAdminProcedure` | **manager** | AdminSceneEditor(manager), AdminProductCatalog(manager) |
| `products.bulkUpdateTags` | `firebaseAdminProcedure` | **manager** | AdminOperationsMonitor(manager) |
| `adminAssets.list` | `firebaseAdminProcedure` | **manager** | AdminAssetsGallery(manager) |
| `adminAssets.upload` | `firebaseAdminProcedure` | **manager** | AdminProductCatalog(manager), AdminAssetsGallery(manager) |
| `systemConfigs.list` | `firebaseAdminProcedure` | **agent** | AdminCustomers(agent) |
| `systemConfigs.save` | `firebaseAdminProcedure` | **agent** | AdminCustomers(agent), AdminDeveloperConsole(developer) |
| `analytics.markerStats` | `firebaseAdminProcedure` | **manager** | - (미사용) |
| `consultationLocks.forceUnlockConsultation` | `firebaseAdminProcedure` | **agent** | AdminCustomers(agent) |
