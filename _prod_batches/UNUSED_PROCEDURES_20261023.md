# 미사용 프로시저 전수 조사표 (2026-10-23)

| 경로 | 종류 | client 호출 수 | admin-qa 호출 수 | 비고 |
|---|---|---|---|---|
| admin.approveUser | mutation | 0 | 0 | 미사용 후보 |
| admin.forceLogout | mutation | 1 | 0 |  |
| admin.listAssignees | query | 5 | 0 |  |
| admin.listUsers | query | 9 | 0 |  |
| admin.me | query | 39 | 2 |  |
| admin.mergeDuplicateUsers | mutation | 1 | 2 |  |
| admin.mySessions | query | 2 | 0 |  |
| admin.previewPurgeUser | query | 1 | 0 |  |
| admin.purgeLeadPii | mutation | 1 | 2 |  |
| admin.purgeUser | mutation | 1 | 2 |  |
| admin.registerProfile | mutation | 1 | 2 |  |
| admin.resendApproval | mutation | 1 | 2 |  |
| admin.revokeSession | mutation | 1 | 2 |  |
| admin.setAssignPause | mutation | 1 | 0 |  |
| admin.setOnboardingDone | mutation | 1 | 2 |  |
| admin.setUserBranch | mutation | 1 | 2 |  |
| admin.setUserRole | mutation | 1 | 3 |  |
| admin.updateUserName | mutation | 1 | 3 |  |
| admin.updateUserRole | mutation | 0 | 0 | 미사용 후보 |
| adminAssets.list | query | 0 | 0 | 미사용 후보 |
| adminAssets.upload | mutation | 4 | 2 |  |
| adminOps.acknowledgeOperationNote | mutation | 1 | 2 |  |
| adminOps.addOperationNote | mutation | 1 | 2 |  |
| adminOps.adminCompatibilityRules | query | 1 | 0 |  |
| adminOps.cancelScheduledPublication | mutation | 0 | 2 |  |
| adminOps.consultationRequests | query | 10 | 0 |  |
| adminOps.conversionFunnel | query | 0 | 0 | 미사용 후보 |
| adminOps.createCompatibilityRule | mutation | 1 | 2 |  |
| adminOps.createManualConsultation | mutation | 1 | 2 |  |
| adminOps.createOrganizationUnit | mutation | 1 | 3 |  |
| adminOps.createPromotionRule | mutation | 1 | 2 |  |
| adminOps.createScheduledPublication | mutation | 0 | 0 | 미사용 후보 |
| adminOps.createTag | mutation | 0 | 3 |  |
| adminOps.deleteOperationNote | mutation | 1 | 0 |  |
| adminOps.deleteOrganizationUnit | mutation | 1 | 3 |  |
| adminOps.findByPhone | query | 1 | 0 |  |
| adminOps.leadDetail | query | 1 | 0 |  |
| adminOps.operationNotes | query | 6 | 0 |  |
| adminOps.organizationUnits | query | 10 | 0 |  |
| adminOps.promotionRules | query | 1 | 0 |  |
| adminOps.runDuePublications | mutation | 1 | 2 |  |
| adminOps.scheduledPublications | query | 0 | 0 | 미사용 후보 |
| adminOps.tags | query | 1 | 0 |  |
| adminOps.unmaskConsultationPhone | mutation | 2 | 2 |  |
| adminOps.updateConsultationRequest | mutation | 1 | 4 |  |
| adminOps.updateOperationNote | mutation | 1 | 0 |  |
| adminOps.updateOrganizationUnit | mutation | 1 | 3 |  |
| adminOps.updateTag | mutation | 0 | 3 |  |
| adminOpsMetrics.getLiveMetrics | query | 2 | 0 |  |
| adminQuotes.getLatest | query | 0 | 0 | 미사용 후보 |
| adminQuotes.getLatestByConsultationId | query | 0 | 0 | 미사용 후보 |
| adminQuotes.list | query | 0 | 0 | 미사용 후보 |
| adminQuotes.save | mutation | 0 | 0 | 미사용 후보 |
| analytics.summary | query | 0 | 0 | 미사용 후보 |
| appointments.create | mutation | 1 | 0 |  |
| appointments.getLatestEstimate | query | 0 | 0 | 미사용 후보 |
| appointments.getLatestEstimateByConsultationId | query | 0 | 0 | 미사용 후보 |
| appointments.getSatisfaction | query | 1 | 0 |  |
| appointments.getSatisfactionByConsultationId | query | 0 | 0 | 미사용 후보 |
| appointments.getUpcomingAlerts | query | 0 | 0 | 미사용 후보 |
| appointments.issueCalendarToken | mutation | 1 | 2 |  |
| appointments.list | query | 3 | 0 |  |
| appointments.saveEstimate | mutation | 1 | 2 |  |
| appointments.submitSatisfaction | mutation | 1 | 2 |  |
| attendance.listAgentsWithStatus | query | 3 | 0 |  |
| attendance.setWorkStatus | mutation | 1 | 2 |  |
| attendance.todayStatus | query | 3 | 0 |  |
| auditLogs.exportCsv | mutation | 1 | 1 |  |
| auditLogs.list | query | 2 | 0 |  |
| auditLogs.logViewerExport | mutation | 1 | 0 |  |
| auditLogs.securityAlerts | query | 1 | 0 |  |
| auth.logout | mutation | 1 | 0 |  |
| auth.me | query | 5 | 3 |  |
| capacity.saveLimits | mutation | 1 | 0 |  |
| capacity.status | query | 1 | 0 |  |
| consultationLocks.forceUnlockConsultation | mutation | 1 | 2 |  |
| consultationLocks.heartbeatLock | mutation | 1 | 2 |  |
| consultationLocks.lockConsultation | mutation | 1 | 4 |  |
| consultationLocks.unlockConsultation | mutation | 1 | 2 |  |
| consultationPortal.confirmReissue | mutation | 1 | 2 |  |
| consultationPortal.get | query | 1 | 0 |  |
| consultationPortal.getReissueStatus | query | 3 | 0 |  |
| consultationPortal.recordEvent | mutation | 1 | 2 |  |
| consultationPortal.reissueLink | mutation | 1 | 2 |  |
| consultationPortal.requestCancel | mutation | 1 | 2 |  |
| consultationPortal.requestDeletion | mutation | 1 | 2 |  |
| consultationPortal.reschedule | mutation | 1 | 2 |  |
| consultations.create | mutation | 4 | 3 |  |
| consultationsExport.exportCsv | mutation | 1 | 2 |  |
| crmActivities.add | mutation | 1 | 2 |  |
| crmActivities.list | query | 5 | 0 |  |
| crmActivities.releaseLock | mutation | 1 | 2 |  |
| crmDispatcher.autoAssign | mutation | 1 | 2 |  |
| crmDispatcher.prepareSmsTemplate | mutation | 1 | 2 |  |
| featureFlags.listAll | query | 2 | 0 |  |
| featureFlags.publicFlags | query | 3 | 0 |  |
| featureFlags.toggle | mutation | 2 | 5 |  |
| growthRules.deleteCompatibilityRule | mutation | 1 | 0 |  |
| growthRules.deletePromotionRule | mutation | 1 | 0 |  |
| growthRules.public | query | 1 | 0 |  |
| growthRules.setCompatibilityActive | mutation | 1 | 0 |  |
| growthRules.setPromotionProducts | mutation | 1 | 0 |  |
| growthRules.setPromotionStatus | mutation | 1 | 0 |  |
| growthRules.updateCompatibilityRule | mutation | 1 | 0 |  |
| growthRules.updatePromotionRule | mutation | 1 | 0 |  |
| homeLayout.check | mutation | 2 | 0 |  |
| homeLayout.editorState | query | 5 | 0 |  |
| homeLayout.publish | mutation | 1 | 0 |  |
| homeLayout.published | query | 5 | 0 |  |
| homeLayout.rollback | mutation | 1 | 0 |  |
| homeLayout.saveDraft | mutation | 1 | 0 |  |
| homeVideo.get | query | 1 | 0 |  |
| homeVideo.reset | mutation | 1 | 0 |  |
| homeVideo.save | mutation | 1 | 0 |  |
| hqReportExport.create | mutation | 1 | 2 |  |
| intake.confirmHqTransferred | mutation | 1 | 2 |  |
| intake.getPacket | query | 3 | 0 |  |
| intake.getPacketByConsultationId | query | 3 | 0 |  |
| intake.getSensitiveRetentionDays | query | 2 | 0 |  |
| intake.logSensitiveCopy | mutation | 1 | 2 |  |
| intake.revealSensitive | mutation | 1 | 2 |  |
| intake.storeSensitive | mutation | 1 | 3 |  |
| intake.submitToHq | mutation | 1 | 2 |  |
| intake.updateHqStage | mutation | 1 | 2 |  |
| intake.updatePacket | mutation | 1 | 2 |  |
| intake.updateSensitiveRetentionDays | mutation | 1 | 1 |  |
| leadInbox.agentPendingCount | query | 0 | 0 | 미사용 후보 |
| leadInbox.claimLead | mutation | 2 | 2 |  |
| leadInbox.consultationRequestsSince | query | 1 | 0 |  |
| leadInbox.latestChange | query | 2 | 0 |  |
| leadInbox.list | query | 12 | 0 |  |
| leadInbox.notifications | query | 3 | 0 |  |
| leadInbox.processCancel | mutation | 1 | 2 |  |
| leadInbox.processDeletion | mutation | 1 | 2 |  |
| leadInbox.readAllNotifications | mutation | 1 | 2 |  |
| leadInbox.readNotification | mutation | 1 | 2 |  |
| leadInbox.updateStage | mutation | 2 | 3 |  |
| leadJunk.remove | mutation | 1 | 0 |  |
| leadReports.getReports | query | 0 | 0 | 미사용 후보 |
| leadReports.getWeeklyTrend | query | 0 | 0 | 미사용 후보 |
| leadSearch.bulkUpdate | mutation | 1 | 2 |  |
| leadSearch.deleteFilter | mutation | 2 | 3 |  |
| leadSearch.listFilters | query | 1 | 0 |  |
| leadSearch.saveFilter | mutation | 3 | 3 |  |
| leadSearch.searchLeads | query | 2 | 0 |  |
| leadSearch.systemStatus | query | 1 | 0 |  |
| leadTimeline.getTimeline | query | 0 | 0 | 미사용 후보 |
| leadTimeline.inboxLeads | query | 0 | 0 | 미사용 후보 |
| leadTimeline.scheduleCallback | mutation | 1 | 0 |  |
| legal.get | query | 1 | 0 |  |
| legal.getForAdmin | query | 1 | 0 |  |
| legal.listVersions | query | 1 | 0 |  |
| legal.update | mutation | 1 | 2 |  |
| llmOps.getApiKeysStatus | query | 2 | 0 |  |
| llmOps.getUsageSummary | query | 1 | 0 |  |
| llmOps.testConnection | mutation | 1 | 1 |  |
| llmOps.translateProductText | mutation | 1 | 2 |  |
| marketingConsents.exportCsv | mutation | 1 | 2 |  |
| marketingConsents.list | query | 2 | 0 |  |
| marketingConsents.optOut | mutation | 1 | 2 |  |
| officialPriceAdmin.applyItems | mutation | 1 | 0 |  |
| officialPriceAdmin.applyPrices | mutation | 0 | 0 | 미사용 후보 |
| officialPriceAdmin.dismiss | mutation | 1 | 0 |  |
| officialPriceAdmin.pending | query | 1 | 0 |  |
| operations.scaleAlerts.list | query | 1 | 0 |  |
| opsDashboard.summary | query | 1 | 0 |  |
| overview.summary | query | 1 | 0 |  |
| partnerAdmin.activePortalTokens | query | 1 | 1 |  |
| partnerAdmin.addLeadNote | mutation | 1 | 2 |  |
| partnerAdmin.advancedAnalytics | query | 3 | 0 |  |
| partnerAdmin.analytics | query | 1 | 0 |  |
| partnerAdmin.approvePartner | mutation | 1 | 3 |  |
| partnerAdmin.campaigns | query | 2 | 0 |  |
| partnerAdmin.careerCards | query | 3 | 0 |  |
| partnerAdmin.changeReferralCode | mutation | 1 | 1 |  |
| partnerAdmin.content | query | 2 | 0 |  |
| partnerAdmin.createReferralCode | mutation | 1 | 2 |  |
| partnerAdmin.createSurvey | mutation | 0 | 0 | 미사용 후보 |
| partnerAdmin.deleteCareerCard | mutation | 1 | 3 |  |
| partnerAdmin.deleteHeroSlide | mutation | 1 | 3 |  |
| partnerAdmin.exportSettlementCsv | mutation | 1 | 2 |  |
| partnerAdmin.getCampaign | query | 0 | 0 | 미사용 후보 |
| partnerAdmin.heroSlides | query | 3 | 0 |  |
| partnerAdmin.leadDetail | query | 2 | 0 |  |
| partnerAdmin.leads | query | 1 | 0 |  |
| partnerAdmin.markPortalLinkSent | mutation | 1 | 2 |  |
| partnerAdmin.messageQueue | query | 2 | 0 |  |
| partnerAdmin.notifications | query | 2 | 0 |  |
| partnerAdmin.readNotification | mutation | 1 | 2 |  |
| partnerAdmin.referralCodes | query | 6 | 0 |  |
| partnerAdmin.referralPerformance | query | 1 | 0 |  |
| partnerAdmin.rejectPartner | mutation | 1 | 2 |  |
| partnerAdmin.revealBankAccount | mutation | 0 | 0 | 미사용 후보 |
| partnerAdmin.revokePortalToken | mutation | 1 | 3 |  |
| partnerAdmin.saveCommission | mutation | 1 | 0 |  |
| partnerAdmin.searchPartners | query | 1 | 0 |  |
| partnerAdmin.setCampaignEnabled | mutation | 1 | 0 |  |
| partnerAdmin.setReferralCodeEnabled | mutation | 1 | 1 |  |
| partnerAdmin.settings | query | 5 | 0 |  |
| partnerAdmin.settlementSummary | query | 0 | 0 | 미사용 후보 |
| partnerAdmin.staffUsers | query | 1 | 0 |  |
| partnerAdmin.templates | query | 2 | 0 |  |
| partnerAdmin.updateLead | mutation | 1 | 2 |  |
| partnerAdmin.updateMessageJob | mutation | 1 | 2 |  |
| partnerAdmin.updateSettings | mutation | 2 | 2 |  |
| partnerAdmin.uploadImage | mutation | 2 | 2 |  |
| partnerAdmin.upsertCampaign | mutation | 1 | 2 |  |
| partnerAdmin.upsertCareerCard | mutation | 1 | 3 |  |
| partnerAdmin.upsertContent | mutation | 1 | 2 |  |
| partnerAdmin.upsertHeroSlide | mutation | 1 | 3 |  |
| partnerAdmin.upsertTemplate | mutation | 1 | 2 |  |
| partnerCampaign.conversions | query | 0 | 0 | 미사용 후보 |
| partnerCampaign.create | mutation | 0 | 0 | 미사용 후보 |
| partnerCampaign.leaderboard | query | 1 | 0 |  |
| partnerCampaign.list | query | 0 | 0 | 미사용 후보 |
| partnerPortal.docs | query | 0 | 0 | 미사용 후보 |
| partnerPortal.getBankAccount | query | 1 | 0 |  |
| partnerPortal.inbox | query | 1 | 0 |  |
| partnerPortal.issueToken | mutation | 1 | 3 |  |
| partnerPortal.myProfile | query | 0 | 0 | 미사용 후보 |
| partnerPortal.myReferralCode | query | 0 | 0 | 미사용 후보 |
| partnerPortal.saveBankAccount | mutation | 1 | 2 |  |
| partnerPortal.summary | query | 1 | 0 |  |
| partnerPortal.uploadDoc | mutation | 0 | 0 | 미사용 후보 |
| partnerReview.complianceFlags | query | 2 | 0 |  |
| partnerReview.getReview | query | 0 | 0 | 미사용 후보 |
| partnerReview.resolveFlag | mutation | 1 | 2 |  |
| partnerReview.submitReview | mutation | 1 | 2 |  |
| partnerSettlement.close | mutation | 1 | 3 |  |
| partnerSettlement.commissionTable | query | 2 | 0 |  |
| partnerSettlement.confirm | mutation | 1 | 5 |  |
| partnerSettlement.confirmHq | mutation | 0 | 0 | 미사용 후보 |
| partnerSettlement.getMonthly | query | 0 | 0 | 미사용 후보 |
| partnerSettlement.listDisputes | query | 2 | 0 |  |
| partnerSettlement.listForMonth | query | 2 | 0 |  |
| partnerSettlement.listHq | query | 0 | 0 | 미사용 후보 |
| partnerSettlement.markPaid | mutation | 1 | 3 |  |
| partnerSettlement.matchHq | mutation | 1 | 2 |  |
| partnerSettlement.resolveDispute | mutation | 1 | 2 |  |
| partnerSettlement.tiers | query | 0 | 0 | 미사용 후보 |
| partnerSettlement.updateCommissionTable | mutation | 1 | 3 |  |
| partnerSettlement.updatePartnerCowaySellerCode | mutation | 1 | 2 |  |
| partnerSettlement.updateTiers | mutation | 0 | 0 | 미사용 후보 |
| partnerWithdraw.withdraw | mutation | 1 | 0 |  |
| portalMessages.list | query | 2 | 0 |  |
| portalMessages.listByConsultationId | query | 2 | 0 |  |
| portalMessages.markRead | mutation | 1 | 2 |  |
| portalMessages.markReadByConsultationId | mutation | 1 | 2 |  |
| portalMessages.send | mutation | 2 | 2 |  |
| portalMessages.sendByConsultationId | mutation | 1 | 2 |  |
| pricingRollback.restoreProductPrice | mutation | 1 | 0 |  |
| pricingRules.applyScheduled | mutation | 1 | 2 |  |
| pricingRules.expirePromotions | mutation | 1 | 2 |  |
| pricingRules.exportPriceTables | query | 1 | 0 |  |
| pricingRules.get | query | 11 | 0 |  |
| pricingRules.history.product | query | 2 | 0 |  |
| pricingRules.history.rules | query | 1 | 0 |  |
| pricingRules.importPriceTables | mutation | 1 | 2 |  |
| pricingRules.save | mutation | 1 | 2 |  |
| pricingRules.specialCodeStats | query | 1 | 0 |  |
| pricingRules.specialCodes.create | mutation | 1 | 3 |  |
| pricingRules.specialCodes.delete | mutation | 1 | 2 |  |
| pricingRules.specialCodes.list | query | 1 | 0 |  |
| pricingRules.specialCodes.update | mutation | 0 | 0 | 미사용 후보 |
| pricingRules.validateSpecialCode | query | 1 | 0 |  |
| products.adminList | query | 14 | 0 |  |
| products.autoMatchImages | mutation | 1 | 2 |  |
| products.bulkUpdateTags | mutation | 0 | 2 |  |
| products.delete | mutation | 1 | 3 |  |
| products.published | query | 13 | 0 |  |
| products.reorder | mutation | 0 | 0 | 미사용 후보 |
| products.sceneOrders | query | 0 | 0 | 미사용 후보 |
| products.seedManifest | mutation | 1 | 1 |  |
| products.upsert | mutation | 1 | 3 |  |
| products.validateReferralCode | query | 2 | 0 |  |
| products.variantDetail | query | 0 | 0 | 미사용 후보 |
| promoLink.counts | query | 1 | 0 |  |
| promoLink.create | mutation | 1 | 0 |  |
| promoLink.list | query | 2 | 0 |  |
| reward.approve | mutation | 2 | 1 |  |
| reward.cancel | mutation | 2 | 0 |  |
| reward.getForLead | query | 3 | 0 |  |
| reward.listPending | query | 3 | 0 |  |
| reward.reject | mutation | 3 | 0 |  |
| reward.request | mutation | 2 | 1 |  |
| rewardSettlement.cancelConfirmed | mutation | 1 | 0 |  |
| rewardSettlement.listAdjustments | query | 2 | 0 |  |
| rewardSettlement.monthSummary | query | 1 | 0 |  |
| rewardSettlement.partnerHistory | query | 2 | 0 |  |
| rewardSettlement.resolveAdjustment | mutation | 1 | 0 |  |
| rewardSettlement.setPartnerPaid | mutation | 1 | 0 |  |
| sceneAnchors.categories | query | 0 | 0 | 미사용 후보 |
| sceneAnchors.deleteCategory | mutation | 0 | 2 |  |
| sceneAnchors.list | query | 0 | 0 | 미사용 후보 |
| sceneAnchors.save | mutation | 0 | 2 |  |
| sceneAnchors.saveCategory | mutation | 0 | 2 |  |
| sceneAnchors.saveProductScale | mutation | 0 | 2 |  |
| securityMfa.challenge.verify | mutation | 1 | 0 |  |
| securityMfa.disable | mutation | 1 | 0 |  |
| securityMfa.enroll.confirm | mutation | 1 | 0 |  |
| securityMfa.enroll.start | mutation | 1 | 2 |  |
| securityMfa.regenerateBackupCodes | mutation | 1 | 0 |  |
| seoAdmin.pingNow | mutation | 1 | 0 |  |
| seoAdmin.status | query | 1 | 0 |  |
| settlementExport.exportRange | mutation | 1 | 0 |  |
| settlementPolicy.history | query | 2 | 0 |  |
| settlementPolicy.setMode | mutation | 1 | 0 |  |
| settlementPolicy.state | query | 3 | 0 |  |
| sharePlan.create | mutation | 2 | 2 |  |
| sharePlan.getVotes | query | 1 | 0 |  |
| sharePlan.resolve | query | 2 | 0 |  |
| sharePlan.vote | mutation | 1 | 2 |  |
| smsSend.preview | query | 1 | 0 |  |
| smsSend.send | mutation | 1 | 0 |  |
| smsSend.templates | query | 1 | 0 |  |
| store.banners | query | 6 | 0 |  |
| store.categories | query | 9 | 0 |  |
| store.product | query | 2 | 0 |  |
| store.reviews | query | 3 | 2 |  |
| store.submitReview | mutation | 1 | 0 |  |
| storeAdmin.bannerDelete | mutation | 1 | 0 |  |
| storeAdmin.bannerList | query | 4 | 0 |  |
| storeAdmin.bannerReorder | mutation | 1 | 0 |  |
| storeAdmin.bannerUpsert | mutation | 1 | 2 |  |
| storeAdmin.categoryDelete | mutation | 1 | 2 |  |
| storeAdmin.categoryList | query | 6 | 0 |  |
| storeAdmin.categoryReorder | mutation | 1 | 2 |  |
| storeAdmin.categoryUpsert | mutation | 1 | 2 |  |
| storeAdmin.reviewDelete | mutation | 1 | 0 |  |
| storeAdmin.reviewList | query | 3 | 0 |  |
| storeAdmin.reviewModerate | mutation | 1 | 0 |  |
| system.health | query | 0 | 0 | 미사용 후보 |
| system.notifyOwner | mutation | 0 | 0 | 미사용 후보 |
| systemConfigs.exportStaticSnapshot | mutation | 1 | 1 |  |
| systemConfigs.getScaleThresholds | query | 1 | 0 |  |
| systemConfigs.health | query | 1 | 0 |  |
| systemConfigs.intakeSchema | query | 2 | 0 |  |
| systemConfigs.list | query | 7 | 0 |  |
| systemConfigs.listAgentSafe | query | 2 | 0 |  |
| systemConfigs.portalIntakeSchema | query | 1 | 0 |  |
| systemConfigs.public | query | 8 | 0 |  |
| systemConfigs.save | mutation | 8 | 2 |  |
| systemConfigs.saveIntakeSchema | mutation | 1 | 2 |  |
| systemConfigs.saveMany | mutation | 1 | 0 |  |
| systemConfigs.updateScaleThresholds | mutation | 1 | 1 |  |
