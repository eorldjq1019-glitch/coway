---
intent: (A) 실데이터 전수 감사(2026-09-07)에서 나온 가짜 폴백·샘플 데이터 제거 — "데이터 없으면 빈 상태, 만들어낸 숫자 금지" (B) 파트너스 오류 표면화 (C) 사장 전용 "본사 월간 보고용 내보내기" — 60일 보관 중인 접수 완료 건의 주민번호 포함, 비밀번호 암호화 xlsx만, 사유 필수·감사로그, 횟수 제한 없음(사장님 2026-09-07)
risk: high
owns:
  - (배치별 owns 참조)
verify: (배치별 verify 참조)
attempt: 1
prior_failure:
  - 과거 배치들이 "데이터 없음"을 숨기려고 12분·100%·샘플 TOP3 같은 값을 폴백으로 넣었다. 이번엔 폴백 값 자체가 불합격 사유다
open:
  - MBO·재고 화면 "준비 중" 숨김은 사장님 확인 대기 — 확인 전엔 15-A에서 메뉴 숨김+준비 중 배너로 처리(되돌리기 쉬움)
---

# HOTFIX15 — 가짜 데이터 정리 + 본사 보고용 내보내기 (2026-09-07, 15-A → 15-B → 15-C)

## 공통 규칙
재해석 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 테스트 삭제·약화 금지. 8로케일 실번역. 배치별 독립 커밋. **폴백으로 숫자·이름·사건을 만들어 넣는 코드는 어디서든 불합격**(빈 상태 컴포넌트 `EmptyState`로 통일). REPORT 원문.

---
## 15-A: 고객용 앱 가짜 데이터 제거
**사실(클로드 감사)**: `useHomeProducts.ts:92-101` 카탈로그 실패·빈값 시 `initialCatalog` 하드코딩 제품·월요금 렌더 / `PartnerLeaderboard.tsx:28-35` + `server/routers/partnerCampaignRouter.ts:39-48` TOP3 리터럴 / `server/db/plannerMbo.ts:37-89` SAMPLE / `server/db/inventoryScm.ts:27,70,104,108` SAMPLE / `AdminDashboard.tsx:70` `?? "12분"` / `AdminReports.tsx:131` `?? 100%`, `:154-156` 68/24/8 / `SecurityAlerts.tsx:20-34`, `ComplianceFlags.tsx:23-33`, `AttributionDisputes.tsx:24-32` 하드코딩 사건 / `ApplicantKanban.tsx:20-24` 3명 / `AdminPlannerMbo.tsx:47-48` "이지은 플래너" / `ctiSalesCopilotCalc.ts:9-31`, `CompetitorBattleCardModal.tsx:21-49` 가격·인증 수치 상수 / `PartnerOnboardingQuestWidget.tsx:19-22` / 死코드 `AdminDashboardSlaKpi`, `demo/AdminHappyCallQueueWidget`, `cti/ObjectionHandlingCard` / `AdminAgentRadarBoard.tsx:16` `"gangnam"` 기본값.
**할 일**
1. 홈 쇼룸: 카탈로그 실패·빈값이면 제품 0개 + 기존 `CatalogUnavailable` 배너만. `initialCatalog`는 관리자 "초기 카탈로그 시드" 용도로만 남기고 렌더 경로에서 제거. 테스트: 실패 시 가격 문자열 0건.
2. 파트너 TOP3: `partnerSettlement` 실데이터(당월 확정 정산 합계 상위 3)로 서버 계산, 없으면 빈 상태. 클라·서버 리터럴 삭제.
3. MBO·재고: 서버 SAMPLE 반환 제거 → `SERVICE_UNAVAILABLE("not_implemented")`. 두 페이지는 라우트 유지하되 **네비 메뉴에서 숨기고** 진입 시 "준비 중" 배너(사장님 확인 대기 항목). `AdminPlannerMbo.tsx` 폴백 이름·100% 삭제.
4. KPI 폴백 삭제: 응대시간 `?? "12분"` → 값 없으면 "—", SLA `?? 100%` → "—", 유입경로 68/24/8 → `analytics.summary` 실데이터(없으면 빈 상태).
5. 보안 이상징후·컴플라이언스 플래그·귀속 분쟁: 하드코딩 초기 state 삭제. 실데이터 소스가 있으면(감사로그 `mask_reveal` 집계, partnerLeads 플래그 필드, referral 분쟁 컬렉션) 연결, 없으면 위젯을 "준비 중"으로 접고 "해결" mutation 노출 금지.
6. 지원자 칸반: `partnerAdmin` 실데이터(없으면 빈 상태). 퀘스트 보상금액: `siteSettings`에서, 없으면 위젯 숨김.
7. CTI 스크립트·배틀카드: 문안을 `systemConfigs/salesCopy`(관리자 시스템 설정에서 편집, president 이상)로 이동. **가격·인증 수치 문구는 전부 삭제**하고 `pricingRules` 값을 참조하는 자리표시자(`{monthlyFee}`)만 허용. 설정이 비어 있으면 위젯 빈 상태.
8. 死코드 3파일 삭제, `"gangnam"` 기본값 → 로그인 사용자 `branchId`(없으면 빈 상태).
9. 하네스 게이트 `check-fake-fallback.mjs`: `client/src`·`server`(테스트 제외)에서 (a) `??` 뒤에 따옴표로 감싼 숫자+단위(분·%·원) 리터럴 (b) `SAMPLE_`·`sampleData`·`DEFAULT_PARTNERS`·`mockLeads` 식별자 (c) KPI·금액 계산 줄의 `Math.random()` — 0건 게이트. 깨뜨려 확인 출력 REPORT.
**owns**: `customer-home/client/src/hooks/useHomeProducts.ts`, `customer-home/client/src/components/admin/**`, `customer-home/client/src/components/home/**`(카탈로그 폴백에 한함), `customer-home/client/src/pages/Admin*.tsx`, `customer-home/client/src/lib/ctiSalesCopilotCalc.ts`, `customer-home/client/src/components/cti/**`, `customer-home/client/src/components/demo/**`, `customer-home/server/db/{plannerMbo,inventoryScm,metrics}.ts`, `customer-home/server/routers/{partnerCampaignRouter,partnerAdmin,adminOpsMetrics,leadReports,systemConfig}.ts`, `customer-home/server/**/*.test.ts`, `customer-home/client/src/**/*.test.tsx`, `customer-home/client/src/locales/*.json`, `customer-home/scripts/check-fake-fallback.mjs`, `customer-home/scripts/harness.mjs`, `_prod_batches/HOTFIX15-A/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX15-A && node scripts/check-fake-fallback.mjs && npm run build && npm run harness`

## 15-B: 파트너스 오류 표면화 + CMS 미입력 표시
**사실**: `partners-recruiting/server/routers.ts:82-97` heroSlides/careerCards가 에러를 삼키고 `[]` → `Home.tsx:124` degraded 배너 절대 미표시. `HeroCollage.tsx:64` statLine 영구 하드코딩(타입 캐스팅), `/strength` 정적 수익 문구가 `evidenceNote` 게이트 미경유, `HomeHeroSwiper.tsx`·`constants/earnings.ts` 死코드.
1. 서버가 에러를 던지게(`TRPCError`), 클라는 `isError`로 배너. CMS 0건(슬라이드·카드·FAQ·수수료·사업자정보)은 **관리자에게만 보이는** "CMS 미입력" 표시(고객에겐 폴백 문구 유지 — 사장님이 관리자에서 입력하면 즉시 교체).
2. `statLine`을 `PublicHeroSlide` 타입에 추가해 CMS 편집 가능. `/strength` 수익 문구는 `recruitingClaims.evidenceNote` 없으면 숨김(홈과 동일 게이트). 死코드 삭제.
3. 테스트: 서버 에러 시 배너 렌더, evidenceNote 없으면 수익 문구 0건.
**owns**: `partners-recruiting/server/routers.ts`, `partners-recruiting/server/db/frontendContent.ts`, `partners-recruiting/shared/**`, `partners-recruiting/client/src/{pages,components}/**`, `partners-recruiting/client/src/**/*.test.tsx`, `partners-recruiting/server/frontendContent.test.ts`(에러 시 `[]` 단언 → TRPCError 단언으로 교체, 케이스 수 유지 — 2026-09-07 추가 승인), `partners-recruiting/client/src/components/HomeHeroSwiper.fallback.test.tsx`(死코드 컴포넌트와 함께 삭제 승인), `_prod_batches/HOTFIX15-B/**`
**verify**: `cd partners-recruiting && node ../customer-home/scripts/check-artifacts.mjs HOTFIX15-B && npm test && npm run build`

## 15-C: 사장 전용 "본사 월간 보고용 내보내기" (주민번호 포함, 암호화 xlsx)
**결정(사장님 2026-09-07)**: 횟수 제한 없음. 사유 필수 + 감사로그로 통제.
1. `server/routers/hqReportExport.ts` `create: presidentProcedure` 입력 `{ from, to, reason(5~200자) }`. 대상: `submittedToHqAt`이 기간 내이고 봉투가 **아직 존재**(60일 보관 중)인 접수 완료 건. 열: 접수일·고객명·연락처 원문·생년월일·주민등록번호 원문·설치 주소·상품·계약번호·담당. 봉투는 서버에서 복호화(`revealSensitiveEnvelope` 재사용, 건마다 열람 감사 대신 내보내기 감사 1건에 `consultationIds` 배열).
2. 파일: **AES-256 암호화 xlsx**(`xlsx-populate` 또는 동등 라이브러리 1개만 추가, 비밀번호 열기 필수). 비밀번호는 서버가 16자 난수 생성 → 응답에 1회 포함(재조회 불가). 평문 CSV 옵션 없음.
3. 다운로드: 파일을 R2 `hq-reports/`에 저장하고 **1회용 서명 URL(10분)** 반환, 다운로드 후 즉시 삭제(또는 24시간 뒤 배치 삭제). 클라이언트는 URL과 비밀번호를 한 화면에 표시하고 "복사" 버튼.
4. 감사로그 `hq_report.export`: actor·기간·사유·건수·consultationIds·파일 sha256. 레이트리밋 **없음**(로그인·역할만).
5. 관리자 인박스 상단 "본사 보고용 내보내기" 버튼 — president·super_admin만 렌더 + 서버 403. 사유 입력 다이얼로그.
6. 테스트: 팀장 403, 사장 200 + 응답에 password·url, 봉투 없는 건 제외, 60일 지난 건 제외, 감사로그 consultationIds 길이 = 건수, 생성 파일이 비밀번호 없이 열리지 않음(라이브러리로 검증).
7. 375px 스크린샷(사장 뷰 버튼·결과 다이얼로그).
**owns**: `customer-home/server/routers/hqReportExport.ts`, `customer-home/server/routers.ts`, `customer-home/server/hqReportExport.test.ts`, `customer-home/server/db/sensitiveEnvelopes.ts`(복호화 배치 함수 추가에 한함), `customer-home/server/storage*.ts`, `customer-home/client/src/components/admin/HqReportExportButton.tsx`, `customer-home/client/src/pages/AdminInbox.tsx`, `customer-home/client/src/components/admin/*.test.tsx`, `customer-home/client/src/locales/*.json`, `customer-home/package.json`, `customer-home/package-lock.json`, `docs/operations-runbook.md`, `_prod_batches/HOTFIX15-C/**`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs HOTFIX15-C && npx vitest run server/hqReportExport.test.ts && npm run build && npm run harness`

## 15-A 추가 항목 (사장님 실클릭 2026-09-07)
10. **배포 직후 옛 청크 404**: 새 배포 뒤 열려 있던 관리자 탭이 `AdminDeveloperConsole-<old>.js`를 요청 → 404(HTML) → "문제가 발생했습니다". `client/src/main.tsx`(또는 라우터 lazy 래퍼)에 동적 import 실패(`Failed to fetch dynamically imported module`/`Expected a JavaScript module`) 감지 시 **세션당 1회 자동 새로고침**(sessionStorage 플래그), 두 번째 실패는 기존 오류 화면. 테스트: 첫 실패 → `location.reload` 호출, 두 번째 → 미호출.
**owns 추가**: `customer-home/client/src/main.tsx`, `customer-home/client/src/lib/lazyWithReload.ts`, `customer-home/client/src/lib/lazyWithReload.test.ts`, `customer-home/client/src/App.tsx`
