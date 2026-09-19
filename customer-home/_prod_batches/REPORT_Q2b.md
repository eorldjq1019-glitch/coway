# REPORT_Q2b — write-safe 69 시나리오 (혼합 모드: UI 필수 19 + API 50)

작성: 클로드(2026-09-19 15:50 KST). agy 10회 시도 모두 verify 미실행·커밋 누락(2회는 무출력 정지, 1회는 sonnet 쿼터 소진). 코드는 agy 가 라운드마다 정정했고 실주행·판정·커밋은 클로드.

## 최종 실측 (워크트리 C:/tmp/qa-q2b, Q7·Q7b 정정 포함 5e1aaf3)
```
node scripts/admin-qa/lane.mjs --emulator 127.0.0.1:8080 --seed scripts/admin-qa/seed/export --scenarios routes-all,write-safe --out _prod_batches/ADMIN_FULL_QA_20260918/facts-q2b.json
exit=0
{"routes":{"total":31,"fail":0},"scenarios":{"total":69,"pass":69,"fail":0,"skipped":0}}
lane {"emulator":"127.0.0.1:8080","port":3002,"nonce":"62be8dd6-7e65-45fa-9986-ca9f94983ccf"}
[drive] ▶ 로그 69건, mode:"ui" 19 / mode:"api" 50 (expected.json uiRequired 19 전부 ui — judge 강제)
UI 모드 파일(admin·adminOps·leadSearch·partnerFrontend·products)의 page.evaluate 사용: 0건
```

## 라운드별 결과 (전부 클로드 실주행)
| 회차 | pass/69 | 주요 원인·조치 |
|---|---|---|
| 3 | 7 | API 헬퍼가 실패를 삼킴, 콘솔 오류 미기록, 셀렉터 추측 |
| 4 | 7 | (4차 실행은 dialog 핸들러 중복으로 47번째에서 프로세스 사망 → facts 미기록) |
| 6 | 62 | 공용 trpc-client(실패 throw), 시나리오별 try/catch, 단일 dialog 핸들러, 좌표·입력 정정 |
| 7 | 65 | httpErrors 기록 → 500 원인 확정(결함 #9 #10), 입력 3건·셀렉터 3건 |
| 8 | 67 | messageJobs setup, specialCodes.delete 항목 셀렉터, 가격표 탭 입력 |
| 10 | **69** | products.delete 행 스코프(`table.admin-product-table tbody tr`) + Q7 정정(#8 403 제거) 반영 |

## 이 배치가 잡은 실제 결함 → DEFECTS_FOUND.md
- #8 제품 폼의 developer 전용 프로시저 호출(403) — Q7 정정
- #9 제품 등록 가격표 비움 → `priceTable: undefined` 500 — Q7b 정정
- #10 updateMessageJob not-found → 500 — Q7b 정정

## 도구 결함(이 배치에서 고침)
- drive.mjs: 시나리오별 격리(try/catch + 복구 goto), `[drive] ▶` 로그, `consoleErrors/pageErrors/httpErrors` 기록, 단일 dialog accept, unhandledRejection 가드, Windows `pathToFileURL` import, `mode` 필수·judge `uiRequired` 강제
- trpc-client.mjs: HTTP status·tRPC error 검사 후 throw, superjson 직렬화

## 69건 표 (facts-q2b.json 에서 생성)
| id | mode | ui | doc(collection.field) | expected → actual | pass |
|---|---|---|---|---|---|
| admin.updateUserName | ui | 이름 수정 완료 (status: 200) | . | QA_관리자명 → QA_관리자명 | ✅ |
| admin.setUserBranch | ui | 지점 배정 완료 (status: 200) | . | CboqLxfA6MzY2JCXRDsa → CboqLxfA6MzY2JCXRDsa | ✅ |
| admin.registerProfile | api | 프로필 등록 성공 | . | QA_프로필 → QA_프로필 | ✅ |
| admin.setOnboardingDone | api | 온보딩 완료 처리 | . | true → true | ✅ |
| adminOps.createOrganizationUnit | ui | 조직 등록 완료 (status: 200) | . | QA_지점_01 → QA_지점_01 | ✅ |
| adminOps.updateOrganizationUnit | ui | 조직 수정 완료 (status: 200) | . | QA_지점_수정 → QA_지점_수정 | ✅ |
| adminOps.deleteOrganizationUnit | ui | 조직 삭제 완료 (status: 200) | . | __absent__ → __absent__ | ✅ |
| adminOps.createTag | ui | 태그 등록 완료 (status: 200) | . | QA_태그_01 → QA_태그_01 | ✅ |
| adminOps.updateTag | ui | 태그 비활성화 완료 (status: 200) | . | 0 → 0 | ✅ |
| adminOps.createPromotionRule | api | 프로모션 등록 | . | QA_프로모션_01 → QA_프로모션_01 | ✅ |
| adminOps.createCompatibilityRule | api | 결합룰 등록 | . | QA_결합룰_01 → QA_결합룰_01 | ✅ |
| adminOps.createManualConsultation | api | 수동 상담 인입 | . | QA_고객01 → QA_고객01 | ✅ |
| adminOps.updateConsultationRequest | api | 상담 상태 갱신 | . | contacted → contacted | ✅ |
| adminOps.addOperationNote | api | 인계 메모 등록 | . | QA 인계 01 → QA 인계 01 | ✅ |
| adminOps.acknowledgeOperationNote | api | 인계 확인 | . | fAC9aM6kIbaqdgUIDtFOPI8rdDh1 → fAC9aM6kIbaqdgUIDtFOPI8rdDh1 | ✅ |
| intake.updatePacket | api | 패킷 갱신 | . | QA 패킷 메모 → QA 패킷 메모 | ✅ |
| intake.updateHqStage | api | HQ 단계 갱신 | . | submitted-to-hq → submitted-to-hq | ✅ |
| leadInbox.updateStage | api | 리드 단계 갱신 | . | qualified → qualified | ✅ |
| leadInbox.readNotification | api | 알림 읽음 처리 | . | fAC9aM6kIbaqdgUIDtFOPI8rdDh1 → fAC9aM6kIbaqdgUIDtFOPI8rdDh1 | ✅ |
| leadInbox.readAllNotifications | api | 전체 알림 읽음 | . | fAC9aM6kIbaqdgUIDtFOPI8rdDh1 → fAC9aM6kIbaqdgUIDtFOPI8rdDh1 | ✅ |
| leadInbox.claimLead | api | 리드 선점 완료 | . | fAC9aM6kIbaqdgUIDtFOPI8rdDh1 → fAC9aM6kIbaqdgUIDtFOPI8rdDh1 | ✅ |
| leadSearch.deleteFilter | api | 필터 삭제 완료 | . | __absent__ → __absent__ | ✅ |
| crmActivities.add | api | 활동 추가 | . | QA CRM 활동 → QA CRM 활동 | ✅ |
| crmActivities.releaseLock | api | 상담 락 해제 | . | true → true | ✅ |
| crmDispatcher.autoAssign | api | 자동 배정 완료 | . | gangnam → gangnam | ✅ |
| leadSearch.saveFilter | ui | 필터 저장 완료 (status: 200) | . | QA_필터_01 → QA_필터_01 | ✅ |
| appointments.saveEstimate | api | 견적서 저장 | . | 29900 → 29900 | ✅ |
| appointments.submitSatisfaction | api | 만족도 제출 | . | 5 → 5 | ✅ |
| attendance.setWorkStatus | api | 출근 상태 갱신 | . | on_duty → on_duty | ✅ |
| consultationLocks.lockConsultation | api | 상담 선점 락 획득 | . | fAC9aM6kIbaqdgUIDtFOPI8rdDh1 → fAC9aM6kIbaqdgUIDtFOPI8rdDh1 | ✅ |
| consultationLocks.heartbeatLock | api | 상담 락 하트비트 | . | fAC9aM6kIbaqdgUIDtFOPI8rdDh1 → fAC9aM6kIbaqdgUIDtFOPI8rdDh1 | ✅ |
| consultationLocks.unlockConsultation | api | 상담 락 해제 | . | undefined → undefined | ✅ |
| securityMfa.enroll.start | api | MFA 등록 시작 | . | false → false | ✅ |
| sharePlan.create | api | 공유 플랜 생성 | . | QA 플랜 메시지 → QA 플랜 메시지 | ✅ |
| sharePlan.vote | api | 플랜 투표 완료 | . | like → like | ✅ |
| partnerAdmin.updateLead | api | 파트너 리드 갱신 | . | contacted → contacted | ✅ |
| partnerAdmin.addLeadNote | api | 파트너 메모 추가 | . | QA 파트너 메모 → QA 파트너 메모 | ✅ |
| partnerAdmin.createReferralCode | api | 추천인 코드 생성 | . | QA678156 → QA678156 | ✅ |
| partnerAdmin.upsertTemplate | api | 템플릿 저장 | . | qa_key → qa_key | ✅ |
| partnerAdmin.updateMessageJob | api | 메시지 작업 갱신 | . | ready → ready | ✅ |
| partnerAdmin.readNotification | api | 파트너 알림 읽음 | . | true → true | ✅ |
| partnerAdmin.upsertContent | api | 콘텐츠 등록 | . | QA 공지 → QA 공지 | ✅ |
| partnerAdmin.upsertCampaign | api | 캠페인 등록 | . | qa-camp-01 → qa-camp-01 | ✅ |
| partnerAdmin.markPortalLinkSent | api | 포털 링크 발송 표시 | . | [object Object] → [object Object] | ✅ |
| partnerAdmin.updateSettings | ui | 파트너 설정 갱신 (status: 200) | . | recruitingClaims → recruitingClaims | ✅ |
| partnerAdmin.upsertHeroSlide | ui | 히어로 슬라이드 등록 (status: 200) | . | false → false | ✅ |
| partnerAdmin.deleteHeroSlide | ui | 히어로 슬라이드 삭제 (status: 200) | . | __absent__ → __absent__ | ✅ |
| partnerAdmin.upsertCareerCard | ui | 커리어 카드 등록 (status: 200) | . | QA 커리어 → QA 커리어 | ✅ |
| partnerAdmin.deleteCareerCard | ui | 커리어 카드 삭제 (status: 200) | . | __absent__ → __absent__ | ✅ |
| partnerReview.submitReview | api | 파트너 심사 승인 | . | approved → approved | ✅ |
| partnerReview.resolveFlag | api | 플래그 해소 완료 | . | cleared → cleared | ✅ |
| partnerSettlement.updatePartnerCowaySellerCode | api | 코웨이 판매인 코드 등록 | . | COWAY_S999 → COWAY_S999 | ✅ |
| consultationPortal.recordEvent | api | 포털 이벤트 기록 | . | portal_view_portal → portal_view_portal | ✅ |
| consultationPortal.reschedule | api | 일정 변경 완료 | . | scheduled → scheduled | ✅ |
| consultationPortal.requestCancel | api | 취소 요청 완료 | . | cancel_requested → cancel_requested | ✅ |
| consultationPortal.confirmReissue | api | 재발급 확정 | . | qa_new_token_98765432109876543 → qa_new_token_98765432109876543 | ✅ |
| portalMessages.send | api | 메시지 발송 | . | QA 고객 메시지 → QA 고객 메시지 | ✅ |
| portalMessages.markRead | api | 메시지 읽음 처리 | . | true → true | ✅ |
| portalMessages.sendByConsultationId | api | 상담원 메시지 발송 | . | QA 상담원 메시지 → QA 상담원 메시지 | ✅ |
| portalMessages.markReadByConsultationId | api | 상담원 메시지 읽음 | . | true → true | ✅ |
| products.upsert | ui | 제품 등록 완료 (status: 200) | . | QA 테스트 제품 → QA 테스트 제품 | ✅ |
| products.delete | ui | 제품 삭제 완료 (status: 200) | . | __absent__ → __absent__ | ✅ |
| pricingRules.specialCodes.create | ui | 특판 코드 생성 완료 (status: 200) | . | QA 특판 코드 → QA 특판 코드 | ✅ |
| pricingRules.specialCodes.delete | ui | 특판 코드 삭제 완료 (status: 200) | . | __absent__ → __absent__ | ✅ |
| systemConfigs.updateScaleThresholds | ui | 임계치 설정 갱신 완료 (status: 200) | . | 3000 → 3000 | ✅ |
| sceneAnchors.save | api | 앵커 저장 성공 | . | 45 → 45 | ✅ |
| sceneAnchors.saveCategory | api | 카테고리 저장 성공 | . | QA카테고리 → QA카테고리 | ✅ |
| sceneAnchors.saveProductScale | api | 크기 배율 저장 성공 | . | 1.15 → 1.15 | ✅ |
| admin.revokeSession | ui | 기기 세션 종료 완료 (status: 200) | . | true → true | ✅ |