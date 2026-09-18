# 관리자 mutation 149건 전체 분류표 (계약 부록)

작성 2026-09-18 / 대상 `C:/Users/cs376/안티그래비티/코웨이/customer-home`
근거: `grep -rn "\.mutation(" server --include=*.ts | grep -v .test.ts` → 149건 (`server/routers` 148 + `server/procedures/manualConsultation.ts` 1)

## 계층 정의

| 계층 | 기준 | 검증 레인 |
|---|---|---|
| A1 | UI 만으로 생성→수정→삭제/원복이 **완결**, 대상은 QA 자기 생성 문서 | 프로덕션 실주행 허용 + 에뮬레이터 |
| A2 | 가역·무해하지만 **삭제 UI 가 없어 문서가 남는다** | 에뮬레이터 (프로덕션 금지) |
| B | 되돌릴 수는 있으나 **공용/고객 화면에 즉시 반영** | 에뮬레이터 (프로덕션 금지) |
| C | **비가역/파괴적** 또는 민감정보 복호화 | 에뮬레이터 전용 |
| D | **외부 시스템 경유**(R2·Supabase·본사·LLM·알림·CSV) | 에뮬레이터에서 자격증명 비우고 코드 경로만 |

`UI 호출처` 열은 `client/src` 기준 상대경로, 테스트 파일 제외. 별칭·`any` 캐스트·옵셔널 체이닝 호출까지 이름 단위로 재확인했다(`intakeTrpc.x`, `(trpc.partnerAdmin as any)?.x?.useMutation` 형태 포함).

---

## 전체 149행

| # | router.procedure | 파일:행 | 권한 프로시저 | 계층 | UI 호출처 파일 | 원복 수단 / 위험 사유 |
|---|---|---|---|---|---|---|
| 1 | admin.registerProfile | server/routers/admin.ts:49 | firebaseAuthedProcedure | A1 | pages/AdminSignUpForm.tsx | 자기 users 문서 — 이전 값 재입력으로 원복 |
| 2 | admin.revokeSession | server/routers/admin.ts:64 | firebaseAgentProcedure | B | components/admin/MySessionsPanel.tsx | 재로그인으로 복구되나 sessionVersion 증가는 되돌릴 수 없음 |
| 3 | admin.updateUserName | server/routers/admin.ts:81 | firebaseAuthedProcedure | A1 | pages/AdminUserApproval.tsx | 이전 이름 재입력 |
| 4 | admin.setUserRole | server/routers/admin.ts:96 | presidentProcedure | C | pages/AdminUserApproval.tsx | 권한 변경 — 자기 강등 시 복구 경로 없음 |
| 5 | admin.updateUserRole | server/routers/admin.ts:97 | presidentProcedure | C | UI 없음 | 위와 동일한 권한 변경인데 화면에서 도달 불가 |
| 6 | admin.approveUser | server/routers/admin.ts:98 | presidentProcedure | C | UI 없음 | 승인을 pending 으로 되돌리는 경로 없음 |
| 7 | admin.setUserBranch | server/routers/admin.ts:99 | presidentProcedure | B | components/admin/AdminUserBranchPicker.tsx | 이전 지점 복원 가능. branchScope 조회 범위가 즉시 바뀐다 |
| 8 | admin.forceLogout | server/routers/admin.ts:118 | presidentProcedure | C | UI 없음 | 타인 세션 강제 무효화 |
| 9 | admin.purgeUser | server/routers/admin.ts:132 | presidentProcedure | C | components/admin/AdminUserPurgeModal.tsx | 사용자 문서 삭제 — 복구 불가 |
| 10 | admin.mergeDuplicateUsers | server/routers/admin.ts:145 | presidentProcedure | C | components/admin/AdminUserPurgeMergeModal.tsx | 계정 병합 — 분리 불가 |
| 11 | admin.purgeLeadPii | server/routers/admin.ts:160 | presidentProcedure | C | components/admin/AdminLeadDetailDrawer.tsx | 고객 PII 영구 삭제 |
| 12 | admin.resendApproval | server/routers/admin.ts:169 | firebaseAuthedProcedure | D | components/admin/PendingApprovalNotice.tsx | 외부 알림 발송(notification.ts:16-24) — 회수 불가 |
| 13 | admin.setOnboardingDone | server/routers/admin.ts:190 | firebaseAuthedProcedure | A2 | components/admin/OnboardingChecklist.tsx | 자기 플래그. 원복 UI 없음(무해) |
| 14 | adminAssets.upload | server/routers/adminAssets.ts:13 | firebaseAdminProcedure | D | components/admin/AdminProductImageUpload.tsx, components/admin/AdminProductSceneImagesTab.tsx, components/admin/studio/AdminImageStudioModal.tsx, pages/AdminAssetsGallery.tsx | R2 실업로드. 자격증명 비우면 가짜 URL 반환(server/storage.ts:54-58) |
| 15 | adminOps.createManualConsultation | server/procedures/manualConsultation.ts:31 | firebaseAgentProcedure | A2 | components/admin/AdminManualLeadModal.tsx | 상담 문서 생성 — 삭제 mutation 없음 |
| 16 | adminOps.unmaskConsultationPhone | server/routers/adminOps.ts:43 | firebaseAgentProcedure | C | components/admin/AdminLeadDetailDrawer.tsx | 전화번호 언마스킹 + 열람 감사로그 |
| 17 | adminOps.updateConsultationRequest | server/routers/adminOps.ts:59 | firebaseAgentProcedure | A2 | components/admin/AdminLeadDetailDrawer.tsx | 이전 값 복원 가능하나 stage/assign activity 로그가 남는다 |
| 18 | adminOps.createPromotionRule | server/routers/adminOps.ts:61 | firebaseAdminProcedure | A2 | pages/AdminGrowthStudio.tsx | 삭제 mutation 없음 — 문서 잔존 |
| 19 | adminOps.createCompatibilityRule | server/routers/adminOps.ts:63 | firebaseAdminProcedure | A2 | pages/AdminGrowthStudio.tsx | 삭제 mutation 없음 — 문서 잔존 |
| 20 | adminOps.createOrganizationUnit | server/routers/adminOps.ts:66 | firebaseAdminProcedure | A1 | pages/AdminBranchManager.tsx | deleteOrganizationUnit 으로 완전 삭제 |
| 21 | adminOps.updateOrganizationUnit | server/routers/adminOps.ts:67 | presidentProcedure | A1 | pages/AdminBranchManager.tsx | 이전 값 복원(자기 생성 조직 한정) |
| 22 | adminOps.deleteOrganizationUnit | server/routers/adminOps.ts:106 | firebaseAdminProcedure | A1 | pages/AdminBranchManager.tsx | 자기 생성 조직만. 기존 조직 삭제는 C 취급 |
| 23 | adminOps.runDuePublications | server/routers/adminOps.ts:117 | firebaseAdminProcedure | C | hooks/useRunDuePublications.ts | 예약 발행 즉시 집행 — 고객 화면 반영 |
| 24 | adminOps.cancelScheduledPublication | server/routers/adminOps.ts:119 | firebaseAdminProcedure | C | pages/AdminOperationsMonitor.tsx | 예약 취소 — 재예약은 별도 작업 |
| 25 | adminOps.addOperationNote | server/routers/adminOps.ts:121 | firebaseAdminProcedure | A2 | components/admin/AdminHandoverNotes.tsx | 삭제 UI 없음(무해) |
| 26 | adminOps.acknowledgeOperationNote | server/routers/adminOps.ts:122 | firebaseAdminProcedure | A2 | components/admin/AdminHandoverNotes.tsx | 확인 표시 원복 불가(무해) |
| 27 | adminOps.createTag | server/routers/adminOps.ts:124 | firebaseAdminProcedure | A1 | pages/AdminTagManager.tsx | updateTag(active:0) 소프트 원복. 하드 삭제 mutation 은 없다 |
| 28 | adminOps.updateTag | server/routers/adminOps.ts:125 | firebaseAdminProcedure | A1 | pages/AdminTagManager.tsx | 이전 값 복원 |
| 29 | adminQuotes.save | server/routers/adminQuotes.ts:20 | agentProcedure | A2 | UI 없음 | 견적 문서 생성, 삭제 UI 없음. 화면에서 도달 불가 |
| 30 | appointments.create | server/routers/appointments.ts:15 | agentProcedure | A2 | UI 없음 | 예약 문서 생성, 삭제 UI 없음. **예약 생성이 화면에서 도달 불가**(AppointmentCalendar 는 토큰 발급만 호출) |
| 31 | appointments.issueCalendarToken | server/routers/appointments.ts:102 | managerProcedure | D | components/admin/AppointmentCalendar.tsx | 외부 캘린더 피드 토큰 발급 — 회수는 재발급뿐 |
| 32 | appointments.saveEstimate | server/routers/appointments.ts:116 | agentProcedure | A2 | components/admin/EstimateEditor.tsx | estimates 문서 생성, 삭제 UI 없음 |
| 33 | appointments.submitSatisfaction | server/routers/appointments.ts:157 | publicProcedure | A2 | components/portal/SatisfactionCard.tsx | 설문 1건 생성, 삭제 UI 없음 |
| 34 | attendance.setWorkStatus | server/routers/attendance.ts:9 | firebaseAgentProcedure | A2 | components/admin/AgentStatusBar.tsx | 상태 재토글 가능하나 agentAttendances 이력이 남는다 |
| 35 | auditLogs.exportCsv | server/routers/auditLogsRouter.ts:33 | superAdminProcedure | D | pages/AdminAuditLogs.tsx | 감사로그 대량 파일 생성 — 유출 표면 |
| 36 | consultationLocks.lockConsultation | server/routers/consultationLocks.ts:11 | firebaseAgentProcedure | A2 | components/admin/AdminLeadDetailDrawer.tsx | unlock 으로 원복. 프로덕션에선 실제 상담원 작업을 막을 수 있다 |
| 37 | consultationLocks.heartbeatLock | server/routers/consultationLocks.ts:45 | firebaseAgentProcedure | A2 | components/admin/AdminLeadDetailDrawer.tsx | 락 연장 — TTL 로 자동 해제 |
| 38 | consultationLocks.unlockConsultation | server/routers/consultationLocks.ts:77 | firebaseAgentProcedure | A2 | components/admin/AdminLeadDetailDrawer.tsx | 재잠금 가능 |
| 39 | consultationLocks.forceUnlockConsultation | server/routers/consultationLocks.ts:105 | firebaseAdminProcedure | C | components/admin/AdminLeadDetailDrawer.tsx | 타 상담원 작업 강제 해제 — 편집 충돌 유발 |
| 40 | consultationPortal.recordEvent | server/routers/consultationPortal.ts:51 | publicProcedure | A2 | components/portal/PortalQuoteCard.tsx | 이벤트 1건 추가, 삭제 없음 |
| 41 | consultationPortal.reschedule | server/routers/consultationPortal.ts:62 | publicProcedure | B | pages/CustomerPortal.tsx | 고객 일정 변경 — 원 일정 복원은 수동 |
| 42 | consultationPortal.reissueLink | server/routers/consultationPortal.ts:103 | publicProcedure | D | components/portal/PortalReissueLinkSection.tsx | 포털 토큰 재발급 + 안내 — 기존 링크 무효화 |
| 43 | consultationPortal.requestCancel | server/routers/consultationPortal.ts:145 | portalCustomerProcedure | B | pages/CustomerPortal.tsx | 취소 요청 — 상태 되돌리기는 수동 |
| 44 | consultationPortal.requestDeletion | server/routers/consultationPortal.ts:158 | portalCustomerProcedure | C | pages/CustomerPortal.tsx | 개인정보 삭제 요청 생성 → 집행되면 비가역 |
| 45 | consultationPortal.confirmReissue | server/routers/consultationPortal.ts:182 | agentProcedure | B | components/admin/LeadMessagesPanel.tsx | 재발급 확정 |
| 46 | consultations.create | server/routers/consultations.ts:171 | publicProcedure | D | components/home/ConsultSentView.tsx, components/promo/usePromoSubmit.ts, hooks/useHomeDialogs.ts | 실 Supabase `consultation_leads` insert(consultations.ts:134-135) + 자동화 큐 + IP 레이트리밋(15분 5건) 소모 |
| 47 | consultationsExport.exportCsv | server/routers/consultationsExport.ts:57 | presidentProcedure | D | components/admin/AdminInboxExportButton.tsx | 고객 PII CSV 생성 |
| 48 | crmActivities.add | server/routers/crmActivitiesRouter.ts:22 | firebaseAgentProcedure | A2 | components/admin/AdminLeadDetailDrawer.tsx | 활동 1건 추가, 삭제 없음 |
| 49 | crmActivities.releaseLock | server/routers/crmActivitiesRouter.ts:53 | firebaseAgentProcedure | A2 | components/admin/AdminLeadDetailDrawer.tsx | 재잠금 가능 |
| 50 | crmDispatcher.prepareSmsTemplate | server/routers/crmDispatcherRouter.ts:7 | firebaseAgentProcedure | D | components/admin/AdminLeadDetailDrawer.tsx | 문구 생성 + crmActivity + auditLog 만. **실발송 구현 자체가 없다**(server/db/crmDispatcher.ts:88-131) |
| 51 | crmDispatcher.autoAssign | server/routers/crmDispatcherRouter.ts:31 | firebaseAgentProcedure | B | components/admin/AdminLeadDetailDrawer.tsx | 재배정 가능하나 배정 activity 가 남는다 |
| 52 | featureFlags.toggle | server/routers/featureFlagsRouter.ts:27 | developerProcedure | C | pages/AdminDeveloperConsole.tsx | 고객 앱 동작이 즉시 바뀐다 |
| 53 | hqReportExport.create | server/routers/hqReportExport.ts:65 | presidentProcedure | D | components/admin/HqReportExportButton.tsx | 본사 리포트 토큰·파일 생성 |
| 54 | intake.updatePacket | server/routers/intake.ts:39 | publicProcedure | A2 | components/portal/PortalIntakeForm.tsx | 패킷 갱신 — 이전 값 복원 수단 없음 |
| 55 | intake.storeSensitive | server/routers/intake.ts:91 | publicProcedure | C | components/portal/PortalSensitiveField.tsx | 민감정보 암호화 저장(sensitiveEnvelopes) |
| 56 | intake.revealSensitive | server/routers/intake.ts:101 | firebaseAgentProcedure | C | components/admin/LeadIntakePanel.tsx | 복호화 — 열람 사실은 되돌릴 수 없다 |
| 57 | intake.logSensitiveCopy | server/routers/intake.ts:109 | firebaseAgentProcedure | C | components/admin/LeadIntakePanel.tsx | 복사 열람 로그 기록 |
| 58 | intake.submitToHq | server/routers/intake.ts:118 | firebaseAgentProcedure | D | components/admin/LeadIntakePanel.tsx | 본사 전송 — 회수 불가 |
| 59 | intake.confirmHqTransferred | server/routers/intake.ts:128 | firebaseAgentProcedure | C | components/admin/LeadIntakePanel.tsx | 전송 확정 상태 — 되돌리기 없음 |
| 60 | intake.updateHqStage | server/routers/intake.ts:138 | firebaseAgentProcedure | B | components/admin/LeadIntakePanel.tsx | 단계 되돌리기 가능 |
| 61 | intake.updateSensitiveRetentionDays | server/routers/intake.ts:152 | presidentProcedure | C | components/admin/AdminRetentionCard.tsx(별칭 `intakeTrpc`:16), pages/AdminSystem.tsx:108(`any` 옵셔널 체이닝) | 보관기간 단축 시 삭제 배치가 즉시 지운다 |
| 62 | leadInbox.updateStage | server/routers/leadInbox.ts:107 | firebaseAgentProcedure | A2 | hooks/useLeadInbox.ts | 단계 되돌리기 가능하나 activity 남음 |
| 63 | leadInbox.readNotification | server/routers/leadInbox.ts:145 | firebaseAgentProcedure | A2 | components/admin/NotificationBell.tsx | 읽음 표시 원복 불가(무해) |
| 64 | leadInbox.readAllNotifications | server/routers/leadInbox.ts:152 | firebaseAgentProcedure | A2 | components/admin/NotificationBell.tsx | 전체 읽음 — 원복 불가(무해) |
| 65 | leadInbox.claimLead | server/routers/leadInbox.ts:157 | firebaseAgentProcedure | B | components/admin/ClaimLeadButton.tsx, hooks/useLeadInbox.ts | 실제 리드를 내 담당으로 가져온다 — 재배정 필요 |
| 66 | leadInbox.processCancel | server/routers/leadInbox.ts:188 | firebaseAgentProcedure | C | components/admin/LeadInboxPanel.tsx | 취소 집행 |
| 67 | leadInbox.processDeletion | server/routers/leadInbox.ts:194 | firebaseAgentProcedure | C | components/admin/LeadInboxPanel.tsx | 삭제 요청 집행 — 복구 불가 |
| 68 | leadSearch.bulkUpdate | server/routers/leadSearch.ts:68 | managerProcedure | C | components/admin/BulkActionBar.tsx | 다건 일괄 변경 — 개별 원복 수단 없음 |
| 69 | leadSearch.saveFilter | server/routers/leadSearch.ts:134 | agentProcedure | A1 | components/admin/LeadSearchBar.tsx | deleteFilter. QA 계정 소유 문서 |
| 70 | leadSearch.deleteFilter | server/routers/leadSearch.ts:143 | agentProcedure | A1 | components/admin/LeadSearchBar.tsx | 자기 저장 필터만 |
| 71 | leadTimeline.addActivity | server/routers/leadTimeline.ts:36 | agentProcedure | A2 | UI 없음 | 타임라인 문서 생성, 삭제 없음. 화면에서 도달 불가(Drawer 의 `addActivity` 는 crmActivities.add 의 지역 변수명) |
| 72 | leadTimeline.scheduleCallback | server/routers/leadTimeline.ts:60 | agentProcedure | A2 | UI 없음 | 콜백 예약 문서 생성, 화면에서 도달 불가 |
| 73 | legal.update | server/routers/legal.ts:14 | presidentProcedure | C | pages/AdminLegalDocs.tsx | 약관 게시 — 고객에게 보이는 법적 문서 |
| 74 | llmOps.testConnection | server/routers/llmOps.ts:38 | developerProcedure | D | components/admin/AdminApiKeyPanel.tsx | 외부 LLM API 호출(과금) |
| 75 | llmOps.translateProductText | server/routers/llmOps.ts:85 | presidentProcedure | D | components/admin/AdminProductFormI18n.tsx | 외부 LLM API 호출(과금) |
| 76 | marketingConsents.exportCsv | server/routers/marketingConsents.ts:98 | presidentProcedure | D | pages/AdminMarketingConsents.tsx | 동의 정보 CSV 생성 |
| 77 | marketingConsents.optOut | server/routers/marketingConsents.ts:162 | managerProcedure | C | pages/AdminMarketingConsents.tsx | 동의 철회 — 재동의는 고객 행위여야 한다 |
| 78 | auth.logout | server/routers/misc.ts:68 | publicProcedure | A2 | UI 없음 | 세션 쿠키 삭제. 화면은 클라이언트 signOut 만 쓴다(감사로그 필터 라벨 문자열이 유일한 문자열 일치) |
| 79 | analytics.markerClick | server/routers/misc.ts:84 | publicProcedure | A2 | UI 없음 | analytics 이벤트 1건 추가. 화면에서 도달 불가 |
| 80 | partnerAdmin.updateLead | server/routers/partnerAdmin.ts:31 | firebaseAgentProcedure | A2 | pages/AdminPartnerLeads.tsx | 이전 값 복원 가능하나 이력 남음 |
| 81 | partnerAdmin.addLeadNote | server/routers/partnerAdmin.ts:37 | firebaseAgentProcedure | A2 | pages/AdminPartnerLeads.tsx | 노트 1건 추가, 삭제 없음 |
| 82 | partnerAdmin.createSurvey | server/routers/partnerAdmin.ts:38 | firebaseAdminProcedure | A2 | UI 없음 | 설문 문서 생성, 삭제 없음. 화면에서 도달 불가 |
| 83 | partnerAdmin.approvePartner | server/routers/partnerAdmin.ts:39 | branchScopedProcedure | C | pages/AdminPartnerLeads.tsx | 파트너 승인 — 되돌리기 경로 없음 |
| 84 | partnerAdmin.rejectPartner | server/routers/partnerAdmin.ts:55 | firebaseAdminProcedure | C | pages/AdminPartnerLeads.tsx | 파트너 반려 |
| 85 | partnerAdmin.createReferralCode | server/routers/partnerAdmin.ts:64 | presidentProcedure | A2 | components/admin/AdminPartnerCodeIssuer.tsx | 코드 문서 생성. 삭제 mutation 없음(비활성화만) |
| 86 | partnerAdmin.changeReferralCode | server/routers/partnerAdmin.ts:65 | presidentProcedure | C | pages/AdminReferralPerformance.tsx | 기존 코드 무효화 — 외부에 배포된 링크가 깨진다 |
| 87 | partnerAdmin.setReferralCodeEnabled | server/routers/partnerAdmin.ts:78 | superAdminProcedure | C | UI 없음 | 코드 활성/비활성 — 화면에서 도달 불가 |
| 88 | partnerAdmin.upsertTemplate | server/routers/partnerAdmin.ts:101 | firebaseAdminProcedure | B | pages/AdminPartnerMessages.tsx | 이전 값 복원 가능. 발송 문구에 즉시 반영 |
| 89 | partnerAdmin.updateMessageJob | server/routers/partnerAdmin.ts:103 | firebaseAdminProcedure | B | pages/AdminPartnerMessages.tsx | 작업 상태 변경 |
| 90 | partnerAdmin.readNotification | server/routers/partnerAdmin.ts:110 | firebaseAdminProcedure | A2 | pages/AdminPartnerAnalytics.tsx | 읽음 표시 원복 불가(무해) |
| 91 | partnerAdmin.updateSettings | server/routers/partnerAdmin.ts:118 | presidentProcedure | B | pages/AdminPartnerSiteSettings.tsx, components/admin/PartnerOnboardingQuestWidget.tsx:20(`any`) | 파트너스 사이트 설정 즉시 반영. 파트너스 앱과 공유 |
| 92 | partnerAdmin.upsertContent | server/routers/partnerAdmin.ts:125 | firebaseAdminProcedure | B | pages/AdminPartnerContent.tsx | 이전 값 복원. 공개 콘텐츠 즉시 반영 |
| 93 | partnerAdmin.upsertCampaign | server/routers/partnerAdmin.ts:128 | firebaseAdminProcedure | B | pages/adminPartner/CampaignCreateSection.tsx | 삭제 mutation 없음. 공개 캠페인 |
| 94 | partnerAdmin.upsertHeroSlide | server/routers/partnerAdmin.ts:130 | presidentProcedure | A1 | components/admin/AdminPartnerHeroSection.tsx | deleteHeroSlide. **`enabled` 기본값 true** → 반드시 false 로 생성. 파트너스 앱과 공유 컬렉션 |
| 95 | partnerAdmin.deleteHeroSlide | server/routers/partnerAdmin.ts:131 | presidentProcedure | A1 | components/admin/AdminPartnerHeroSection.tsx | 자기 생성 슬라이드만 |
| 96 | partnerAdmin.upsertCareerCard | server/routers/partnerAdmin.ts:135 | presidentProcedure | A1 | components/admin/AdminPartnerCareerSection.tsx | deleteCareerCard. **`enabled` 기본값 true** → false 로 생성 |
| 97 | partnerAdmin.deleteCareerCard | server/routers/partnerAdmin.ts:136 | presidentProcedure | A1 | components/admin/AdminPartnerCareerSection.tsx | 자기 생성 카드만 |
| 98 | partnerAdmin.uploadImage | server/routers/partnerAdmin.ts:139 | presidentProcedure | D | components/admin/AdminPartnerHeroSection.tsx, components/admin/AdminPartnerCareerSection.tsx | R2 실업로드 |
| 99 | partnerAdmin.exportSettlementCsv | server/routers/partnerAdmin.ts:146 | presidentProcedure | D | components/admin/AdminReferralSettlementCard.tsx | 정산 CSV 생성(계좌·금액) |
| 100 | partnerAdmin.revealBankAccount | server/routers/partnerAdmin.ts:157 | presidentProcedure | C | UI 없음 | 계좌 복호화 — 화면에서 도달 불가한데 고위험 |
| 101 | partnerAdmin.revokePortalToken | server/routers/partnerAdmin.ts:180 | branchScopedProcedure | C | components/admin/PartnerTokenIssuer.tsx:59(`(trpc.partnerAdmin as any)?.…?.useMutation?.`) | 파트너 포털 링크 무효화. 방어적 옵셔널 체이닝으로 호출돼 타입 검사를 안 받는다 |
| 102 | partnerAdmin.markPortalLinkSent | server/routers/partnerAdmin.ts:191 | firebaseAdminProcedure | B | components/admin/PartnerTokenIssuer.tsx | 발송 표시 — 되돌리기 수동 |
| 103 | partnerCampaign.create | server/routers/partnerCampaignRouter.ts:57 | managerProcedure | A2 | UI 없음 | 캠페인 문서 생성, 삭제 없음. 화면에서 도달 불가 |
| 104 | partnerPortal.issueToken | server/routers/partnerPortal.ts:37 | branchScopedProcedure | D | components/admin/PartnerTokenIssuer.tsx | 외부 공유용 포털 토큰 발급 |
| 105 | partnerPortal.uploadDoc | server/routers/partnerPortal.ts:107 | publicProcedure | D | UI 없음 | R2 문서 업로드. 화면에서 도달 불가 |
| 106 | partnerPortal.saveBankAccount | server/routers/partnerPortal.ts:164 | publicProcedure | C | components/partner/PartnerBankAccountCard.tsx | 계좌 정보 암호화 저장 |
| 107 | partnerReview.submitReview | server/routers/partnerReviewRouter.ts:26 | managerProcedure | A2 | components/admin/PartnerReviewPanel.tsx | 리뷰 1건 생성, 삭제 없음 |
| 108 | partnerReview.resolveFlag | server/routers/partnerReviewRouter.ts:69 | managerProcedure | B | components/admin/ComplianceFlags.tsx | 컴플라이언스 플래그 해소 표시 |
| 109 | partnerSettlement.close | server/routers/partnerSettlementRouter.ts:41 | presidentProcedure | C | components/admin/SettlementBoard.tsx | 정산 마감 — 재개 경로 없음 |
| 110 | partnerSettlement.confirm | server/routers/partnerSettlementRouter.ts:53 | presidentProcedure | C | components/admin/SettlementBoard.tsx | 정산 확정 |
| 111 | partnerSettlement.markPaid | server/routers/partnerSettlementRouter.ts:66 | presidentProcedure | C | components/admin/SettlementBoard.tsx | 지급 완료 표시 — 회계 사실 기록 |
| 112 | partnerSettlement.resolveDispute | server/routers/partnerSettlementRouter.ts:79 | managerProcedure | C | components/admin/AttributionDisputes.tsx | 분쟁 종결 |
| 113 | partnerSettlement.updateCommissionTable | server/routers/partnerSettlementRouter.ts:94 | presidentProcedure | C | components/admin/AdminCommissionTableCard.tsx | 수수료율 변경 — 이후 정산 금액에 반영 |
| 114 | partnerSettlement.updateTiers | server/routers/partnerSettlementRouter.ts:105 | presidentProcedure | C | UI 없음 | 등급 테이블 변경 — 화면에서 도달 불가 |
| 115 | partnerSettlement.matchHq | server/routers/partnerSettlementRouter.ts:116 | managerProcedure | C | components/admin/HqSettlementUpload.tsx | 본사 실적 매칭 결과 확정 |
| 116 | partnerSettlement.confirmHq | server/routers/partnerSettlementRouter.ts:162 | presidentProcedure | C | UI 없음 | 본사 정산 확정 — 화면에서 도달 불가한데 고위험 |
| 117 | partnerSettlement.updatePartnerCowaySellerCode | server/routers/partnerSettlementRouter.ts:175 | presidentProcedure | B | components/admin/AdminReferralSettlementCard.tsx | 이전 코드 복원 가능 |
| 118 | portalMessages.send | server/routers/portalMessages.ts:15 | publicProcedure | B | components/portal/PortalMessages.tsx, components/portal/RemoteInstallRequest.tsx | 고객에게 메시지 발송 — 회수 불가(문서는 남는다) |
| 119 | portalMessages.markRead | server/routers/portalMessages.ts:55 | publicProcedure | A2 | components/portal/PortalMessages.tsx | 읽음 표시 원복 불가(무해) |
| 120 | portalMessages.sendByConsultationId | server/routers/portalMessages.ts:73 | agentProcedure | B | components/admin/LeadMessagesPanel.tsx | 상담원 → 고객 메시지 발송 |
| 121 | portalMessages.markReadByConsultationId | server/routers/portalMessages.ts:112 | agentProcedure | A2 | components/admin/LeadMessagesPanel.tsx | 읽음 표시 원복 불가(무해) |
| 122 | pricingRules.save | server/routers/pricingRules.ts:32 | presidentProcedure | C | pages/AdminPricingRules.tsx | 가격 규칙 저장 — 고객 견적가 즉시 변경 |
| 123 | pricingRules.specialCodes.create | server/routers/pricingRules.ts:64 | presidentProcedure | A1 | pages/AdminPricingRules.tsx:22 | specialCodes.delete. 문서 id = 코드값 |
| 124 | pricingRules.specialCodes.update | server/routers/pricingRules.ts:73 | presidentProcedure | B | UI 없음 | 특판 코드 수정 — 화면에는 생성·삭제만 있다 |
| 125 | pricingRules.specialCodes.delete | server/routers/pricingRules.ts:82 | presidentProcedure | A1 | pages/AdminPricingRules.tsx:23 | 자기 생성 코드만 |
| 126 | pricingRules.expirePromotions | server/routers/pricingRules.ts:110 | presidentProcedure | C | hooks/useRunDuePublications.ts | 프로모션 일괄 만료 — 복구 수단 없음 |
| 127 | pricingRules.importPriceTables | server/routers/pricingRules.ts:149 | presidentProcedure | C | components/admin/pricing/AdminPriceTableBulk.tsx | 가격표 일괄 교체 |
| 128 | pricingRules.applyScheduled | server/routers/pricingRules.ts:164 | presidentProcedure | C | hooks/useRunDuePublications.ts | 예약 가격 즉시 적용 |
| 129 | products.upsert | server/routers/products.ts:87 | firebaseAdminProcedure | A1 | components/admin/AdminProductForm.tsx | products.delete. 입력에 `visible` 있음 → **false 로 생성** |
| 130 | products.reorder | server/routers/products.ts:118 | firebaseAdminProcedure | B | UI 없음 | 카탈로그 정렬 변경 — 화면에서 도달 불가 |
| 131 | products.delete | server/routers/products.ts:126 | firebaseAdminProcedure | A1 | pages/AdminProductCatalog.tsx | 자기 생성 제품만. 기존 제품은 C |
| 132 | products.bulkUpdateTags | server/routers/products.ts:132 | firebaseAdminProcedure | C | components/admin/AdminBulkTagManager.tsx | 다건 태그 일괄 변경 — 개별 원복 없음 |
| 133 | products.autoMatchImages | server/routers/products.ts:151 | presidentProcedure | D | components/admin/AdminProductForm.tsx | R2 자산 조회·매칭 후 카탈로그 갱신 |
| 134 | products.seedManifest | server/routers/products.ts:179 | presidentProcedure | C | components/admin/CatalogSeedButton.tsx | 카탈로그 전체 덮어쓰기 |
| 135 | sceneAnchors.save | server/routers/sceneAnchors.ts:20 | managerProcedure | B | components/admin/AdminSceneAnchorEditor.tsx | 이전 값 복원 가능. 3D 쇼룸 배치 즉시 반영 |
| 136 | sceneAnchors.saveCategory | server/routers/sceneAnchors.ts:45 | managerProcedure | B | components/admin/AdminSceneCategoryList.tsx | 이전 값 복원 가능 |
| 137 | sceneAnchors.deleteCategory | server/routers/sceneAnchors.ts:62 | managerProcedure | C | components/admin/AdminSceneCategoryList.tsx | 카테고리 삭제 — 재생성 필요 |
| 138 | sceneAnchors.saveProductScale | server/routers/sceneAnchors.ts:81 | managerProcedure | B | components/admin/AdminSceneAnchorEditor.tsx | 이전 값 복원 가능 |
| 139 | securityMfa.enroll.start | server/routers/securityMfa.ts:35 | firebaseAuthedProcedure | A2 | components/admin/MfaSetup.tsx:26 | 미완료면 상태 변화 없음. 시크릿 생성 — 에이전트는 값 취급 금지 |
| 140 | securityMfa.enroll.confirm | server/routers/securityMfa.ts:64 | firebaseAuthedProcedure | C | components/admin/MfaSetup.tsx:31 | MFA 등록 확정 — 해제는 disable 뿐. **에이전트 금지(TOTP 계산)** |
| 141 | securityMfa.challenge.verify | server/routers/securityMfa.ts:96 | firebaseAuthedProcedure | A2 | components/admin/MfaChallenge.tsx:23 | 검증 시도 기록. **에이전트 금지(TOTP 계산)** |
| 142 | securityMfa.regenerateBackupCodes | server/routers/securityMfa.ts:114 | firebaseAuthedProcedure | C | components/admin/MfaChallenge.tsx:41 | 기존 백업코드 전량 무효화 |
| 143 | securityMfa.disable | server/routers/securityMfa.ts:132 | firebaseAuthedProcedure | C | components/admin/MfaRecoveryPanel.tsx | MFA 무력화 — 보안 등급 하락 |
| 144 | sharePlan.create | server/routers/sharePlan.ts:9 | publicProcedure | A2 | components/home/SelfQuoteSheet.tsx, hooks/useHomeDialogs.ts | 공유 플랜 문서 생성, 삭제 없음 |
| 145 | sharePlan.vote | server/routers/sharePlan.ts:85 | publicProcedure | A2 | pages/SharedPlanPage.tsx | 투표 1건 추가, 취소 없음 |
| 146 | systemConfigs.saveIntakeSchema | server/routers/systemConfigs.ts:73 | firebaseAdminProcedure | C | components/admin/AdminIntakeSchemaEditor.tsx | 고객 접수 폼 스키마 변경 — 기존 접수 데이터와 불일치 발생 |
| 147 | systemConfigs.save | server/routers/systemConfigs.ts:123 | firebaseAdminProcedure | C | components/admin/AdminApiKeyPanel.tsx, components/admin/AdminDiscountSettings.tsx, components/admin/AdminSmsIntegrationPanel.tsx, pages/AdminSystem.tsx | 시스템 설정 — 고객 앱이 구독해 즉시 반영 |
| 148 | systemConfigs.exportStaticSnapshot | server/routers/systemConfigs.ts:186 | managerProcedure | D | pages/AdminSystem.tsx | 정적 스냅샷 파일 생성 |
| 149 | system.notifyOwner | server/_core/systemRouter.ts:16 | firebaseAdminProcedure | D | UI 없음 | 외부 알림 발송(notification.ts). 화면에서 도달 불가 |

---

## 계층별 소계

| 계층 | 건수 | 프로덕션 실주행 |
|---|---|---|
| A1 | 17 | 허용 (노출 플래그 off + 즉시 삭제 + 원장) |
| A2 | 39 | 금지 (삭제 UI 없음 → 문서 잔존) |
| B | 23 | 금지 (공용/고객 화면 즉시 반영) |
| C | 50 | 금지 (비가역·민감정보) |
| D | 20 | 금지 (외부 시스템 도달) |
| **합계** | **149** | |

## "UI 없음" 소계 — 19건

| 계층 | mutation |
|---|---|
| A2 (8) | adminQuotes.save, appointments.create, leadTimeline.addActivity, leadTimeline.scheduleCallback, auth.logout, analytics.markerClick, partnerAdmin.createSurvey, partnerCampaign.create |
| B (2) | pricingRules.specialCodes.update, products.reorder |
| C (7) | admin.approveUser, admin.updateUserRole, admin.forceLogout, partnerAdmin.setReferralCodeEnabled, partnerAdmin.revealBankAccount, partnerSettlement.updateTiers, partnerSettlement.confirmHq |
| D (2) | partnerPortal.uploadDoc, system.notifyOwner |
| **합계** | **19** (8+2+7+2) |

### 판정이 뒤집힌 2건 (최초 추출에서 "UI 없음"으로 잡혔다가 취소)

| mutation | 실제 호출 | 왜 놓쳤나 |
|---|---|---|
| intake.updateSensitiveRetentionDays | components/admin/AdminRetentionCard.tsx:16 (`intakeTrpc.updateSensitiveRetentionDays.useMutation`), pages/AdminSystem.tsx:108 (`(trpc as any).intake?.…?.useMutation`) | 라우터를 별칭 변수에 담거나 `any` + 옵셔널 체이닝으로 부르면 `trpc.X.Y.useMutation` 정규식에 안 걸린다 |
| partnerAdmin.revokePortalToken | components/admin/PartnerTokenIssuer.tsx:59 (`(trpc.partnerAdmin as any)?.revokePortalToken?.useMutation?.`) | 동일 |

### 중첩 라우터 보정 (2단 grep 으로는 "UI 없음"으로 오판된다)

`securityMfa.enroll.start` / `securityMfa.enroll.confirm` / `securityMfa.challenge.verify`, `pricingRules.specialCodes.create` / `.update` / `.delete` — 파일 안의 키 이름은 `start`·`create` 등이지만 tRPC 경로는 3단이다.

### 2026-09-19 추가 (Q2c) — 150번째 mutation

| # | router.procedure | 파일:행 | 권한 | 계층 | UI 호출처 | 비고 |
|---|---|---|---|---|---|---|
| 150 | systemConfigs.updateScaleThresholds | server/routers/systemConfigsScale.ts | presidentProcedure | B | components/admin/ScaleThresholdsCard.tsx | Q2c 에서 실체화. 이전에는 클라이언트가 존재하지 않는 `systemConfig.updateScaleThresholds` 를 any 캐스트로 호출해 프로덕션 404 였다 |

계층 소계 갱신: B 23 → 24, write-safe 기대 68 → 69, 총 150.
