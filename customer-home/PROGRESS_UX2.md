# UX2 진행 및 검증 리포트 (PROGRESS_UX2.md)

## 1. 삭제한 라벨 수
- **상단 장식 배지 제거**: 1곳 (`AdminShell.tsx` 의 "✨ 실시간 운영 모드" 배지 및 eyebrow 구분자 `/`)
- **인라인 영어 대문자 장식 라벨 제거**: 총 18곳
  1. `AdminAssetsGallery.tsx:80`: `MEDIA LIBRARY`
  2. `AdminAuditLogs.tsx:75`: `WORM IMMUTABLE AUDIT TRAIL`
  3. `AdminCustomers.tsx:42`: `LEAD PIPELINE · SYSTEM CONFIG`
  4. `AdminDashboard.tsx:86`: `LIVE OPERATIONS & SLA CONTROL`
  5. `AdminGrowthStudio.tsx:22`: `PROMOTION & COMPATIBILITY`
  6. `AdminOperationsMonitor.tsx:36`: `BRANCH AUTOMATION & HANDOVER`
  7. `AdminPartnerAnalytics.tsx:36`: `LAST 30 DAYS`
  8. `AdminPartnerHub.tsx:45`: `OPERATIONAL HUB`
  9. `AdminPartnerLeads.tsx:76`: `PARTNER RECRUITING`
  10. `AdminPartnerMessages.tsx:105`: `MESSAGE CONTROL`
  11. `AdminPartnerSiteSettings.tsx:67`: `CHANNEL SETTINGS`
  12. `AdminProductCatalog.tsx:110`: `CATALOG & PRICING MASTER`
  13. `AdminSystem.tsx:126`: `OPERATIONS & INFRASTRUCTURE`
  14. `AdminTagManager.tsx:59`: `CONTROLLED VOCABULARY`
  15. `AdminUserApproval.tsx:87`: `USER ACCESS CONTROL`
  16. `AdminCommissionTableCard.tsx:45`: `PARTNER PAYOUT`
  17. `AdminManualLeadModal.tsx:94`: `DIRECT INBOUND ENTRY`
  18. `CompetitorBattleCardModal.tsx:41`: `FACT BATTLE CARD`

## 2. 바꾼 명칭 수 (세컨드잡 / 파트너 구분)
- **세컨드잡** (사업·프로그램·사이트·지원서 대상): 총 38건
  - `AdminAuditLogs.tsx`: "파트너스 승인" → "세컨드잡 승인" (1건)
  - `AdminPartnerAnalytics.tsx`: 제목, 알림 문구, AdminShell title (3건)
  - `AdminPartnerHub.tsx`: title, h1 헤딩 (2건)
  - `AdminPartnerLeads.tsx`: 토스트 메시지, h1 헤딩, 부제목, 빈 상태 안내문, 승인/거절 컨펌창 2건, title (7건)
  - `AdminPartnerSiteSettings.tsx`: h1 헤딩, 채널 설명, 산출근거 placeholder, title (4건)
  - `AdminCommissionTableCard.tsx`: h3 "파트너스 건당 단가표" → "세컨드잡 건당 단가표" (1건)
  - `AdminPartnerCareerSection.tsx`: h2 헤딩, 성공 스토리 placeholder (2건)
  - `AdminPartnerCommissionTab.tsx`: 토스트, h2 헤딩, 정책 설명, 저장 버튼 (4건)
  - `AdminPartnerHeroSection.tsx`: 히어로 슬라이드 설명 문구 (1건)
  - `AdminReferralSettlementCard.tsx`: h2 헤딩, 빈 목록 안내문 (2건)
  - `PartnerReviewPanel.tsx`: 교육 이수 체크박스, 정식 승인 버튼 (2건)
  - `AdminPartnerContent.tsx`: AdminShell title (1건)
  - `AdminPartnerFrontend.tsx`: AdminShell title (1건)
  - `AdminPricingRules.tsx`: 탭 버튼 명칭 (1건)
  - `AdminReferralPerformance.tsx`: 링크 복사 토스트 메시지 (1건)
  - `AdminVisitorAnalytics.tsx`: 앱 선택 버튼, 퍼널 통계 라벨 (2건)
  - 테스트 단언 기대 문자열: `AdminPartnerCommissionTab.test.tsx` (2건), `AdminPartnerLeads.test.tsx` (1건)
- **파트너** (사람 한 명 / 추천인 대상): 총 5건
  - `AdminPartnerCareerSection.tsx`: Alt 텍스트 placeholder "30대 주부 파트너스" → "30대 주부 파트너" (1건)
  - `AdminPartnerPicker.tsx`: 타이틀 "추천인 파트너스 (소개 건)" → "추천인 파트너 (소개 건)" (1건)
  - `AdminPartnerPicker.tsx`: 검색 placeholder "파트너스 코드" → "추천인 코드" (1건)
  - `AdminReferralSettlementCard.tsx`: 테이블 헤더 "파트너스명" → "파트너명" (1건)
  - `AdminReferralPerformance.test.tsx`: mock 데이터 라벨 "우수 파트너스" → "우수 파트너" (1건)

## 3. 남은 '파트너스' 줄 (주석·식별자만 잔존)
- `customer-home/client/src/components/admin/AdminCommissionTableCard.tsx:14` (코드 주석: `* 파트너스 건당 단가표 편집.`)
- `customer-home/client/src/components/admin/AdminPartnerCareerSection.tsx:81` (코드 주석: `{/* 1. 신규 파트너스 첫 14일 Quick-Win 3단계 도전 퀘스트 위젯 */}`)
- `customer-home/client/src/pages/AdminPartnerHub.tsx:51` (코드 주석: `{/* 6대 파트너스 설정 탭 바 */}`)

## 4. verify 실행 결과 (끝 10줄)
```
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v4.1.11 A:/안티그래비티/코웨이-laneUX/customer-home


 Test Files  37 passed (37)
      Tests  138 passed (138)
   Start at  19:14:29
   Duration  15.50s (transform 18.35s, setup 1.16s, import 107.37s, tests 25.06s, environment 58.06s)
```
