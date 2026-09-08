# 코웨이 관리자·파트너스 고도화 — 2차 실행 플랜 (빠진 항목 전부, goal 모드용)

> 프로젝트: `C:/Users/cs376/안티그래비티/코웨이` (앱: `customer-home/`, 파트너스 앱: `partners-recruiting/`). 백엔드: Firestore(firebase-admin, 서버 경유만) + Supabase(보조·분석) + R2(자산). **외부 서비스(SMS·알림톡·슬랙·외부 LLM) 사용 금지.**
> 작성 2026-09-03. 1차(`ADMIN_EXECUTION_PLAN.md`) 실행 결과 A1·A2만 플랜대로였고 나머지는 다른 내용이 구현됐다(커밋 e1dc544~3bb86d6, 되돌리지 않음). 이 문서는 **빠진 항목만** 다시 배치로 자른 것이다.

## 0. 실행 규칙 — 1차에서 어긴 것을 막기 위한 조항이 추가됐다
1. **이 문서를 요약·재작성·재해석하지 않는다.** 배치 제목·번호·할 일 항목을 그대로 쓴다. 커밋 메시지는 `<ID>: <이 문서의 배치 제목>`. 이 문서에 없는 기능을 대신 만들지 않는다. 항목이 불가능하면 REPORT.md에 "미완: 이유"를 적고 **다음 항목을 계속한다**(대체 기능으로 채우지 않는다).
2. **순서대로** M0 → M1 → M2 → M3 → M4 → M5 → M6 → M7 → M8 → M9 → M10 → M11 → M12 → M13 → M14.
3. 배치마다: 계약 읽기 → 구현 → `verify` 실행(반드시 `node scripts/check-artifacts.mjs <ID>` 포함) → 통과하면 **소유 경로만** 커밋(`git add -A -- <owns>` 후 `git commit -m "<ID>: <제목>" -- <owns>`) → `_prod_batches/PROGRESS_ADMIN_2.md`에 `- [x] <ID> <해시> <시각>` → 다음. `verify` **두 번** 실패하면 멈추고 보고.
4. **산출물 명세 `_prod_batches/ARTIFACTS.json`은 수정 금지.** 여기 적힌 파일·심볼·grep 패턴이 완료 기준이다. `wired`에 적힌 컴포넌트·훅은 실제 화면·라우터에서 import돼야 한다(1차의 `PartnerContractModal`처럼 만들어 두고 안 붙이면 FAIL).
5. 금지: `git push`, `--force`, 세컨드브레인(`C:/Users/cs376/second-brain`) 읽기·쓰기, 외부 API 신규 연동, 프로시저 등급 하향, 하네스 게이트 약화·삭제, 개인정보(전화·이메일·이름) 로그 출력, 기존 커밋 수정(`rebase`·`amend`).
6. 규정: **파일 200줄 초과 금지**(래칫 baseline보다 늘면 하네스 FAIL). `server/routers/adminOps.ts`는 198줄, `admin.ts` 162줄, `partnerAdmin.ts` 143줄이므로 **새 프로시저는 새 라우터 파일**에 만들고 `server/routers.ts`에 등록한다. 신규 UI 문구는 8개 로케일(`ko,en,ms,th,id,vi,zh,ja`) 정적 키(관리자 화면은 ko 필수·나머지 ko 복사 허용) — **1차는 로케일 키를 하나도 안 넣었다. 이번엔 배치마다 ko.json diff가 있어야 한다.** ESM 상대 import `.js` 확장자, 서버 검증 zod, 실패는 `captureServerError`+`sync_failures`.
7. 이미 있는 것은 재사용한다: `AdminLeadTimeline.tsx`, `AdminDashboardLiveFeed.tsx`, `AdminDashboardSlaKpi.tsx`, `RoleGate`(`AdminAuth.tsx`에서 사용), `attendance.todayStatus`, `consultationLocks.heartbeatLock`(1차 B1), `AdminAuditLogs.tsx`(1차 E1), `partnerPortal.ts`(1차 P-A), `referralCookie.ts`(1차 F), `AdminReferralSettlementCard.tsx`·`partnerSettlementExport.ts`(1차 D3), `PartnerContractModal.tsx`·`partnerOnboardingQuestCalc.ts`·`PartnerOnboardingQuestWidget.tsx`(1차, 미배선).
8. 하네스는 배치 끝에 한 번. 각 배치 끝에 `_prod_batches/<ID>-<slug>/REPORT.md`(변경 파일·줄 수, 테스트 출력, `check-artifacts` 출력, 하네스 마지막 6줄, 미완·판단 사항).

---

## M0 — 산출물 검사 게이트 `check-artifacts`
**할 일**
1. `customer-home/scripts/check-artifacts.mjs <ID>`: 코웨이 루트의 `_prod_batches/ARTIFACTS.json`을 읽어 (a) `files` 전부 존재, (b) `grep`의 `[파일, 정규식]` 전부 매치, (c) `wired`의 각 심볼이 `customer-home/client/src`, `customer-home/server`, `partners-recruiting/client/src`, `partners-recruiting/server` 안에서 **그 심볼을 export하는 파일과 `*.test.*` 를 제외한** 다른 파일에 1건 이상 등장. 하나라도 실패하면 항목별로 출력하고 exit 1. ID가 명세에 없으면 exit 2.
2. `customer-home/scripts/check-artifacts.test.mjs`(node:test): 임시 폴더에 가짜 명세로 files 누락·grep 불일치·wired 미사용 세 경우가 각각 FAIL, 정상 케이스 PASS.
3. `package.json` scripts에 `"check-artifacts": "node scripts/check-artifacts.mjs"` 추가.
**owns**: `customer-home/scripts/check-artifacts.mjs`, `customer-home/scripts/check-artifacts.test.mjs`, `customer-home/package.json`
**verify**: `cd customer-home && node --test scripts/check-artifacts.test.mjs && node scripts/check-artifacts.mjs M0 && npm run harness`

---

## M1 — 실시간 인입 코어 (1차 B1 원안, 결함7)
**사실**: 목록 폴링 15초(`AdminDashboard.tsx`, `AdminKanbanCRM.tsx`). 운영자 알림 문서는 `consultations.ts`가 생성하지만 읽는 화면 없음, `adminOps.notifications`=manager. `consultationLocks.lock`·`heartbeatLock` 있음. `adminOps.ts`는 198줄 → 새 라우터 `leadInbox.ts`.
**할 일**
1. 서버 `server/routers/leadInbox.ts`(agent): `consultationRequestsSince({ updatedAfter })` 변경분만(지점 스코프 유지), `notifications`·`readNotification`·`readAllNotifications`(알림 문서에 `readBy: string[]`, 대상: 배정자+manager 이상, 미배정이면 전원), `claimLead({ id })` = `consultationLocks.lock` + `assigneeId=me`를 한 번에(락 실패 시 배정하지 않음, 감사로그). `server/db/notifications.ts`에 쿼리 분리. `routers.ts`에 등록.
2. 훅 `client/src/hooks/useLeadInbox.ts`: 탭 보임 3초·숨김 30초 폴링(`visibilitychange`), `since` 커서, 새 리드 diff를 콜백으로.
3. 훅 `client/src/hooks/useNewLeadAlert.ts`: 새 리드 → 토스트 + 알림음(`public/sounds/new-lead.mp3`, 최초 클릭 후 활성, 설정 토글은 localStorage) + 탭 제목 `(n) 신규 상담` + 브라우저 `Notification`(권한 요청 버튼, 허용 시 백그라운드).
4. UI: `NewLeadToast`(고객 이름 마스킹·채널·"열기"), `NotificationBell`(미읽음 배지·목록·읽음 처리), `ClaimLeadButton`("내가 받기"). `AdminShell` 상단에 Bell, 칸반 카드에 Claim 버튼.
5. SLA: 접수 후 미응대 30분 카드 빨강·툴팁, 4시간 초과 팀장 알림 문서(값은 `systemConfigs.sla`, 기본 30/240분). 기존 `AdminDashboardSlaKpi`와 값 공유.
6. `server/leadInbox.test.ts`: since 커서, 알림 대상 계산, claimLead 원자성(락 실패 시 배정 안 함), readBy 갱신.
7. 로케일: `newLeadToast.*`, `notificationBell.*`, `claimLead.*`, `sla.*` 키 8개 로케일.
**owns**: `customer-home/server/routers/leadInbox.ts`, `customer-home/server/routers.ts`, `customer-home/server/db/{notifications,crm}.ts`, `customer-home/server/leadInbox.test.ts`, `customer-home/client/src/hooks/{useLeadInbox,useNewLeadAlert}.ts`, `customer-home/client/src/components/admin/{NotificationBell,NewLeadToast,ClaimLeadButton,AdminKanbanCRM,AdminDashboardSlaKpi}.tsx`, `customer-home/client/src/pages/{AdminShell,AdminDashboard}.tsx`, `customer-home/client/public/sounds/**`, `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && npm test -- server/leadInbox.test.ts && node scripts/check-artifacts.mjs M1 && npm run harness`

---

## M2 — 화면 정직화 + 승인 대기 + 온보딩 (1차 C1 원안, 결함8·9, R14, R24)
**할 일**
1. 목업(`AdminHappyCallQueueWidget.tsx`, `components/admin/callcenter/**`, `AdminCallCenter.tsx`의 AI 콜센터 보드)을 `client/src/demo/`로 **이동**(git mv), `RoleGate minRole="developer"` 안에서만 렌더, 사이드 메뉴 항목도 developer만, "데모" 배지. 다른 등급에서는 메뉴·라우트 모두 보이지 않는다.
2. 승인 대기·거절 화면 `PendingApprovalNotice.tsx`: 안내 문구, 관리자 연락처(`systemConfigs.contact`), "승인 요청 다시 보내기" → `admin.resendApproval`(president 이상에게 알림 문서, 10분 쿨다운은 `users.lastApprovalRequestAt`).
3. R24 온보딩 `OnboardingChecklist.tsx`: 승인 후 첫 로그인에 체크리스트(프로필 이름, 브라우저 알림 허용, 알림음 허용, 근무 상태 설정) → `admin.setOnboardingDone`으로 `users.onboardingDone=true`. 완료 전엔 `AdminShell` 상단에 고정 카드.
4. 로케일 `onboarding.*`, `pendingApproval.*`, `demo.badge`.
**owns**: `customer-home/client/src/demo/**`, `customer-home/client/src/components/admin/AdminHappyCallQueueWidget.tsx`, `customer-home/client/src/components/admin/callcenter/**`, `customer-home/client/src/pages/{AdminCallCenter,AdminAuth,AdminShell,AdminDashboard}.tsx`, `customer-home/client/src/components/admin/{OnboardingChecklist,PendingApprovalNotice,AdminSidebar}.tsx`, `customer-home/client/src/App.tsx`, `customer-home/server/routers/admin.ts`, `customer-home/server/db/admin.ts`, `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs M2 && npm run harness`

---

## M3 — 방문자 행동 분석 R31 (1차 D3 원안, 고객용 + 파트너스용, 자체 구현)
**할 일**
1. 공통 스키마 `customer-home/shared/analytics.ts`(zod 이벤트 타입, 개인정보 필드명 금지 목록). 클라이언트 `client/src/lib/track.ts`: 익명 `sid`(localStorage, 30일), 배치 큐(5초/20건), `navigator.sendBeacon("/api/track")`, `visibilitychange`·`pagehide`로 체류 마감. 이벤트: `page_view`, `step`(housing_select/showroom/product_sheet/cart/consult_open/consult_submit), `scene_view{scene,dwellMs}`, `portal_open`, `cta_click{kind}`. 홈 컴포넌트(`components/home/**`)에 호출 삽입(`HomeConsultModal` 열기·제출 포함).
2. 서버 `server/_core/track.ts`: `POST /api/track`(무인증, 본문 ≤ 32KB·≤ 50건, IP는 sha256 해시만, UA는 mobile/desktop/bot 분류만) → Supabase `analytics_events(app, sid, ts, type, name, props jsonb, ua_class, ip_hash)`, Supabase 미설정 시 Firestore `analytics_events` 폴백(`server/db/analyticsEvents.ts`). `app.ts`에 라우트 1개. Supabase 테이블 DDL은 `docs/analytics_events.sql`로 동봉(실행은 사장님).
3. `server/routers/analytics.ts` `summary({ app, from, to })`(manager): 일별 방문·세션·재방문, 퍼널 단계 도달·이탈률, 씬/섹션 체류 상위 10, 유입(referrer·UTM·share·partner), 기기·언어. 결과 60초 메모리 캐시.
4. 화면 `AdminVisitorAnalytics.tsx`(`/admin/visitors`, manager): 앱 스위치(customer/partners), 방문 그래프, 퍼널 막대, 체류 히트리스트, 유입 표, 기기·언어 도넛. 차트는 `components/admin/charts/{BarChart,FunnelBars,Donut}.tsx` SVG 자체 구현(recharts 없음). 사이드바 메뉴 추가.
5. 파트너스 앱: `partners-recruiting/client/src/lib/track.ts` 복사(app="partners"), `Home`·`CampaignLanding`·`Apply`에 `page_view`, `section_view{section,dwellMs}`, `apply_start`, `apply_submit`. 파트너스 서버 `index.ts`에 `/api/track` 라우트(customer-home과 같은 Supabase 테이블, `app` 구분).
6. `server/analytics.test.ts`: 본문 크기·건수 제한, 개인정보 필드(phone/email/name) 포함 시 거부, 퍼널 집계, 폴백 경로.
7. 로케일 `visitorAnalytics.*`.
**owns**: `customer-home/shared/analytics.ts`, `customer-home/client/src/lib/track.ts`, `customer-home/client/src/components/home/**`(이벤트 호출 삽입만), `customer-home/server/_core/{app,track}.ts`, `customer-home/server/db/analyticsEvents.ts`, `customer-home/server/routers/analytics.ts`, `customer-home/server/routers.ts`, `customer-home/server/analytics.test.ts`, `customer-home/client/src/pages/AdminVisitorAnalytics.tsx`, `customer-home/client/src/components/admin/charts/**`, `customer-home/client/src/components/admin/AdminSidebar.tsx`, `customer-home/client/src/App.tsx`, `customer-home/docs/analytics_events.sql`, `partners-recruiting/client/src/lib/track.ts`, `partners-recruiting/client/src/pages/**`(이벤트 호출), `partners-recruiting/server/index.ts`, `partners-recruiting/server/track.ts`, `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && npm test -- server/analytics.test.ts && node scripts/check-artifacts.mjs M3 && npm run harness && cd ../partners-recruiting && npm run check && npm test`

---

## M4 — 상담 생성 견고화 + 자동 배정 + 중복 리드 + 유입 경로 (1차 A3 원안, 결함6, R10, R5, R29)
**사실**: `routers/consultations.ts:111-117` 활동 기록이 try 밖. 자동 배정 `db/crmDispatcher.ts`는 수동 호출. 출근 상태 `attendance.todayStatus`.
**할 일**
1. 활동 기록·알림·추천·동기화를 모두 try 안(실패 → `sync_failures`), 상담 생성은 항상 성공 응답.
2. R29 유입 경로: `client/src/lib/leadSource.ts`가 `{ referrer, utm_source/medium/campaign, shareToken?, partnerCode?, cta: "phone"|"kakao"|"form" }`를 만들고 `useHomeDialogs`가 상담 입력 `source`로 포함(zod 선택 필드), 문서에 저장, 칸반 카드 배지.
3. R5 중복: 같은 정규화 전화번호로 30일 내 리드가 있으면 새 문서 대신 기존 문서에 `duplicateOf`·`reopenedAt`·`reapplyCount` 기록 + 활동 "재신청", 응답은 기존 포털 토큰. 카드에 "재신청 n회".
4. R10 자동 배정 `server/db/autoAssign.ts`: `systemConfigs.autoAssign = { enabled, mode:"roundRobin", onlyOnDuty:true }`. 출근 상태 agent 중 오늘 배정 수 최소자에게 배정, 없으면 미배정 + 팀장 알림 문서(M1 `notifications` 재사용). 배정 시 감사로그.
5. 테스트 `autoAssign.test.ts`(라운드로빈·출근자 없음), `consultations.dedupe.test.ts`(30일 병합, 활동 실패 시에도 200).
6. 로케일 `leadSource.*`, `reapply.*`.
**owns**: `customer-home/server/routers/consultations.ts`, `customer-home/server/db/{crmDispatcher,crm,syncFailures,autoAssign}.ts`, `customer-home/server/{autoAssign,consultations.dedupe}.test.ts`, `customer-home/client/src/hooks/useHomeDialogs.ts`, `customer-home/client/src/lib/leadSource.ts`, `customer-home/client/src/components/admin/AdminKanbanCRM.tsx`, `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && npm test -- server/autoAssign.test.ts server/consultations.dedupe.test.ts && node scripts/check-artifacts.mjs M4 && npm run harness`

---

## M5 — 상담원 실무 화면 (1차 C2 원안, R3, R4, R6, R22)
**할 일**
1. R3 인박스 `AdminInbox.tsx`(`/admin/inbox`, agent): 내 리드(신규·진행), SLA 임박, 오늘 콜백 예정, 미응답 3일. agent의 기본 랜딩을 인박스로(manager 이상은 대시보드 유지).
2. R4 콜백 `CallbackScheduler.tsx`: 리드에 `callbackAt`·`callbackNote`, 도래 시 M1 알림 채널로(폴링에서 감지), 완료/연기. 서버는 새 라우터 `leadTimeline.ts`에 `setCallback`.
3. R6 결과 템플릿 `ConsultResultForm.tsx`: 활동 추가 시 체크리스트(주거형태·관심 품목·예산·설치 가능 여부·다음 액션) → `metadataJson` 구조화 저장, 카드 요약.
4. R22 통합 타임라인: `leadTimeline.get`이 활동·상태 변경·알림·포털 열람·배정 이력을 시간순 한 목록으로(`server/db/timeline.ts`). 기존 `AdminLeadTimeline.tsx`가 이것을 쓰도록 교체.
5. `server/timeline.test.ts`: 병합 정렬, 콜백 도래 판정.
6. 로케일 `inbox.*`, `callback.*`, `consultResult.*`.
**owns**: `customer-home/client/src/pages/AdminInbox.tsx`, `customer-home/client/src/components/admin/{CallbackScheduler,ConsultResultForm,AdminLeadTimeline,AdminLeadDetailDrawer,AdminSidebar}.tsx`, `customer-home/client/src/App.tsx`, `customer-home/server/routers/leadTimeline.ts`, `customer-home/server/routers.ts`, `customer-home/server/db/{crm,crmActivities,timeline}.ts`, `customer-home/server/timeline.test.ts`, `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && npm test -- server/timeline.test.ts && node scripts/check-artifacts.mjs M5 && npm run harness`

---

## M6 — 팀장·운영 (1차 D1 원안, R19, R20, R21, R12)
**할 일**
1. R19 검색 `server/routers/leadSearch.ts` `searchLeads({ q, status[], assignee, from, to })`(정규화 전화번호·이름 prefix, 지점 스코프), 저장 필터 `server/db/savedFilters.ts`(사용자별). UI `LeadSearchBar.tsx`를 `AdminCustomers` 테이블 탭 상단에.
2. R20 일괄 `bulkUpdate({ ids, assigneeId?, status?, tags? })`(manager), 감사로그 일괄. UI `BulkActionBar.tsx`(다중 선택).
3. R21 설정 `SystemConfigForm.tsx`(manager): SLA(30분/240분), 자동 배정 on/off·근무시간, 콜백 기본 간격. 시크릿 항목은 president. `AdminCustomers` 설정 탭에 배치.
4. R12 `SystemStatusWidget.tsx`: 마지막 백업 시각(`backups` 메타 문서 — `scripts/backupFirestore.mjs`가 완료 시 `system_meta/backups`에 기록), `sync_failures` 건수·최근 5건, `/api/health` 결과(R2·Redis 설정 여부). `AdminOperationsMonitor`에 배치.
5. `server/leadSearch.test.ts`: 전화 정규화 검색, 지점 스코프, bulk 감사로그 건수.
6. 로케일 `leadSearch.*`, `bulk.*`, `systemConfig.*`, `systemStatus.*`.
**owns**: `customer-home/server/routers/{leadSearch,systemConfigs}.ts`, `customer-home/server/routers.ts`, `customer-home/server/db/{crm,savedFilters}.ts`, `customer-home/server/leadSearch.test.ts`, `customer-home/scripts/backupFirestore.mjs`, `customer-home/client/src/components/admin/{LeadSearchBar,BulkActionBar,SystemStatusWidget,SystemConfigForm,AdminCustomerTable,AdminCustomerSettingsTab}.tsx`, `customer-home/client/src/pages/{AdminCustomers,AdminOperationsMonitor}.tsx`, `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && npm test -- server/leadSearch.test.ts && node scripts/check-artifacts.mjs M6 && npm run harness`

---

## M7 — 성과·분석 (1차 D2 원안, R15, R18, R8, R11)
**할 일**
1. `server/db/statusHistory.ts`: 상태 변경마다 `statusHistory[]` 추가(`crm.ts`의 update 경로에서 호출).
2. R15 퍼널·R18 성과 `server/db/analyticsLeads.ts`: 접수→연락→방문→계약→설치 도달·이탈률(기간 필터), 상담원별 처리 건수·평균 첫 응답 시간(접수→첫 활동)·전환율. 라우터 `leadReports.ts`(manager).
3. R8 파트너 귀속: 칸반 카드·상세에 추천 파트너·코드·커미션 상태.
4. R11 리포트 `AdminReports.tsx`(`/admin/reports`, manager): 주간 접수·전환·SLA 준수율·상담원 순위, CSV. `FunnelChart.tsx`·`AgentPerformanceTable.tsx`. `AdminPlannerMbo`에 성과 연결.
5. `server/analyticsLeads.test.ts`: 퍼널 이탈률, 첫 응답 시간 산식.
6. 로케일 `reports.*`.
**owns**: `customer-home/server/db/{analyticsLeads,statusHistory,crm}.ts`, `customer-home/server/routers/leadReports.ts`, `customer-home/server/routers.ts`, `customer-home/server/analyticsLeads.test.ts`, `customer-home/client/src/pages/{AdminReports,AdminPlannerMbo}.tsx`, `customer-home/client/src/components/admin/{FunnelChart,AgentPerformanceTable,AdminKanbanCRM,AdminLeadDetailDrawer,AdminSidebar}.tsx`, `customer-home/client/src/App.tsx`, `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && npm test -- server/analyticsLeads.test.ts && node scripts/check-artifacts.mjs M7 && npm run harness`

---

## M8 — 고객 루프 (1차 E1 원안, R7, R17, R23, R30)
**할 일**
1. R17 `server/db/portalEvents.ts`: 포털 열람·견적 보기·일정 확인 이벤트 → M5 타임라인·카드 표시. `consultationPortal.ts`에서 기록.
2. R7 견적 재생성 `EstimateEditor.tsx`: 관리자에서 항목 수정 → PDF 재생성(`pdfEstimateUtils` 재사용) → `estimates` 서브컬렉션 게시, 포털은 최신본 표시.
3. R23 일정 `server/db/appointments.ts` + 라우터 `appointments.ts`: 설치·방문 일정, `AppointmentCalendar.tsx` 주간 뷰, iCal `/api/calendar.ics?token=`(관리자 토큰, `app.ts` 라우트 1개), 전날 알림(M1 채널).
4. R30 설문 `SatisfactionCard.tsx`: 상담 완료 전환 시 포털에 5점+한 줄, `server/db/satisfaction.ts`, 결과는 M7 리포트에 열 추가.
5. `server/appointments.test.ts`: 겹침 방지, ics 형식, 전날 알림 대상.
6. 로케일 `estimate.*`, `appointment.*`, `satisfaction.*`(고객 화면이므로 8개 로케일 번역 필수).
**owns**: `customer-home/server/db/{portalEvents,estimates,appointments,satisfaction,timeline}.ts`, `customer-home/server/routers/{consultationPortal,appointments}.ts`, `customer-home/server/routers.ts`, `customer-home/server/_core/app.ts`, `customer-home/server/appointments.test.ts`, `customer-home/client/src/pages/{CustomerPortal,AdminReports}.tsx`, `customer-home/client/src/components/portal/**`, `customer-home/client/src/components/admin/{EstimateEditor,AppointmentCalendar,AdminLeadDetailDrawer}.tsx`, `customer-home/client/src/lib/pdfEstimateUtils*.ts`, `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && npm test -- server/appointments.test.ts && node scripts/check-artifacts.mjs M8 && npm run harness`

---

## M9 — 보안·규정 (1차 E2 원안, R27, R25, R26, R9)
**할 일**
1. R27 TOTP `server/_core/mfa.ts`: `otplib` 설치(외부 서비스 아님), 등록(QR은 자체 SVG), 검증, 백업 코드 8개(해시 저장). manager 이상은 첫 로그인 시 설정 강제(`MfaSetup.tsx`). 세션 JWT에 `mfa:true` 없으면 manager 이상 프로시저 거부(`trpc.ts`·`sdk.ts`). **developer·super_admin 계정 잠금 방지**: `MFA_ENFORCE=false` env면 경고만.
2. R25 이상 징후 `server/db/securityAlerts.ts`: 10분 내 번호 해제 ≥ 10건, 22~06시 접근, 실패 로그인 5회 → `security_alerts` + president 알림(M1 채널). 관리자 진입 시 평가(G9b 방식). `SecurityAlerts.tsx`를 `AdminOperationsMonitor`에.
3. R26 보유기간 `server/db/retention.ts`: `systemConfigs.retentionDays`(기본 365) 경과 리드 전화·이름 `***` 마스킹, 삭제 요청은 즉시. 관리자 진입 시 실행 + `retention_runs` 이력.
4. R9 `AdminAuditLogs.tsx`(1차 E1)에 필터 추가: 행위자·행위 종류(번호 해제·역할 변경·삭제)·기간. `AdminAuditLog.tsx`(구)는 삭제하고 라우트를 새 화면으로.
5. `mfa.test.ts`(코드 검증·백업 코드 1회성), `retention.test.ts`(기준일 경계).
6. 로케일 `mfa.*`, `security.*`, `retention.*`.
**owns**: `customer-home/server/_core/{mfa,trpc,sdk}.ts`, `customer-home/server/db/{securityAlerts,retention,admin}.ts`, `customer-home/server/routers/{admin,auditLogsRouter}.ts`, `customer-home/server/{mfa,retention}.test.ts`, `customer-home/client/src/pages/{AdminAuth,AdminAuditLog,AdminAuditLogs}.tsx`, `customer-home/client/src/pages/AdminAuditLog.css`, `customer-home/client/src/components/admin/{MfaSetup,SecurityAlerts}.tsx`, `customer-home/client/src/pages/AdminOperationsMonitor.tsx`, `customer-home/client/src/App.tsx`, `customer-home/package.json`, `customer-home/package-lock.json`, `customer-home/.env.example`, `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && npm test -- server/mfa.test.ts server/retention.test.ts && node scripts/check-artifacts.mjs M9 && npm run harness`

---

## M10 — 품질 (1차 F 원안, R13, G8b)
**할 일**
1. G8b: Pretendard·Plus Jakarta Sans self-host(`client/public/fonts/*.woff2`, OFL.txt 동봉), `index.html`의 CDN `<link>` 제거, `preload`. WebP: `scripts/convert-webp.mjs`(`sharp` devDependency)로 `public/assets/scene_*.jpg` → `.webp` 생성, `SceneImage.tsx`를 `<picture>`로. `check-public-artifacts.mjs`가 webp 누락을 잡도록 확장.
2. R13 관리자 모바일: 375px에서 인박스·칸반·리드 상세·알림 동작(가로 스크롤·44px 터치). 체크리스트 `docs/qa/admin-mobile.md`.
3. 데모 잔재·미사용 코드 정리(삭제 목록을 REPORT에).
**owns**: `customer-home/client/index.html`, `customer-home/client/public/fonts/**`, `customer-home/client/public/assets/**/*.webp`, `customer-home/scripts/{convert-webp,check-public-artifacts}.mjs`, `customer-home/client/src/components/home/1an/SceneImage.tsx`, `customer-home/client/src/pages/Admin*.css`, `customer-home/client/src/index.css`, `customer-home/docs/qa/**`, `customer-home/package.json`, `customer-home/package-lock.json`
**verify**: `cd customer-home && npm run build && node scripts/check-bundle-size.mjs && node scripts/check-public-artifacts.mjs && node scripts/check-artifacts.mjs M10 && npm run harness`

---

## M11 — 파트너 셀프 포털 (1차 P-A 원안, P1, P6, P11)
**사실**: 1차가 `server/routers/partnerPortal.ts`(148줄)를 만들었으나 화면 없음. 파트너스 앱 라우트 `/`, `/strength`, `/tools`, `/customer`, `/campaign/:slug`, `/survey`, `/apply`.
**할 일**
1. 인증(외부 없음): 승인 파트너에게 포털 토큰(`/partner/p/:token`, 90일, 재발급) — `partnerPortal.issueToken`(manager), `PartnerTokenIssuer.tsx`로 관리자에서 발급·복사. `server/db/partnerPortal.ts`에 토큰 해시 저장·검증.
2. P1 `PartnerHome.tsx`(파트너스 앱): 내 추천 리드(상태·접수일, 고객 정보 마스킹), 이번 달 예상 커미션·확정 정산 이력, 내 코드·공유 링크·QR(SVG 자체 생성).
3. P6 `PartnerInbox.tsx`: 관리자 공지·템플릿 메시지(`partnerMessages`) 읽음 확인. `AdminPartnerMessages`의 "발송"이 인박스 전달로 동작(`partnerMessaging.ts`).
4. P11 `PartnerDocs.tsx`: 관리자 업로드(R2) 자료 목록·열람 로그(`server/db/partnerDocs.ts`).
5. 파트너스 서버 `index.ts`에 customer-home tRPC로의 `/api/partner-portal/*` 프록시 라우트(토큰 헤더 전달).
6. `partnerPortal.test.ts`: 토큰 만료·재발급 무효화, 마스킹.
7. 로케일: 파트너스 앱 문구(ko).
**owns**: `customer-home/server/routers/partnerPortal.ts`, `customer-home/server/db/{partnerPortal,partnerMessaging,partnerDocs}.ts`, `customer-home/server/partnerPortal.test.ts`, `customer-home/client/src/pages/AdminPartnerMessages.tsx`, `customer-home/client/src/pages/AdminPartnerLeads.tsx`, `customer-home/client/src/components/admin/PartnerTokenIssuer.tsx`, `partners-recruiting/client/src/pages/partner/**`, `partners-recruiting/client/src/App.tsx`, `partners-recruiting/server/index.ts`, `partners-recruiting/server/partnerPortalProxy.ts`, `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && npm test -- server/partnerPortal.test.ts && node scripts/check-artifacts.mjs M11 && npm run harness && cd ../partners-recruiting && npm run check`

---

## M12 — 정산·규칙 (1차 P-B 원안, P2, P3, P7)
**사실**: 1차 D3가 월별 집계 카드·CSV(`partnerSettlementExport.ts`), 1차 P-B가 `PartnerContractModal.tsx`(미배선)를 만들었다.
**할 일**
1. P2 워크플로 `server/db/partnerSettlements.ts`: `settlements/{yyyy-mm}` 마감(`closeMonth` 집계 스냅샷) → 확정(manager) → 지급 완료(`markPaid`, president) → 이력. 파트너별 명세·이의 제기(파트너 포털 `PartnerSettlement.tsx`, 사유·상태). 정산서 PDF(기존 PDF 유틸). `SettlementBoard.tsx`를 `AdminReferralPerformance`에. 기존 CSV 유지.
2. P3 규칙: `partnerSettings.commission = { tiers:[{name,rate,minLeads}], monthlyBonus }` 편집 UI(president, `AdminPartnerSiteSettings`), `computeReferralPayout`이 등급별 요율 적용(테스트 확장). `PartnerContractModal`을 파트너 포털 첫 진입에 배선(동의 기록 `contractAcceptedAt`).
3. P7 분쟁: 같은 고객(정규화 전화) 30일 내 두 파트너 코드 → 규칙(`first`|`last`, 설정) + `attributionDisputes` 기록 + `AttributionDisputes.tsx` 팀장 판정(재귀속·감사로그).
4. `partnerSettlement.workflow.test.ts`: 상태 전이 순서 강제, 등급 요율, 분쟁 규칙.
5. 로케일 `settlement.*`, `dispute.*`.
**owns**: `customer-home/server/db/{partnerSettlements,partnerReferrals,partnerSettings}.ts`, `customer-home/server/routers/partnerSettlementRouter.ts`, `customer-home/server/routers.ts`, `customer-home/server/partnerSettlement.workflow.test.ts`, `customer-home/shared/referralPayout*.ts`, `customer-home/client/src/pages/{AdminReferralPerformance,AdminPartnerSiteSettings}.tsx`, `customer-home/client/src/components/admin/{SettlementBoard,AttributionDisputes}.tsx`, `partners-recruiting/client/src/pages/partner/**`, `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && npm test -- server/partnerSettlement.workflow.test.ts && node scripts/check-artifacts.mjs M12 && npm run harness && cd ../partners-recruiting && npm run check`

---

## M13 — 성과·모집 (1차 P-C 원안, P4, P8, P9, P10)
**할 일**
1. P4 `LinkQrGenerator.tsx`: 캠페인·채널별 UTM 자동 부여(`utm_source/medium/campaign`), QR SVG, M3 이벤트에 `partnerCode`·`utm` 연결. `AdminPartnerCampaigns`에.
2. P8 `PartnerLeaderboard.tsx` + 월간 리포트(manager) + 30일 무활동 파트너 목록(`partnerAnalytics.inactivePartners`)·재활성 체크.
3. P9 캠페인 slug별 전환율(M3 데이터): 방문→지원 시작→제출. `server/db/partnerCampaigns.ts`.
4. P10 지원서: `Apply.tsx` 미완성 이어하기(localStorage), 지원 상태 파이프라인(접수→면접→계약) `ApplicantKanban.tsx`를 `AdminPartnerLeads`에, 퍼널 수치.
5. 로케일 `partnerCampaign.*`, `leaderboard.*`, `applicant.*`.
**owns**: `customer-home/server/db/{partnerLeads,partnerAnalytics,partnerCampaigns}.ts`, `customer-home/server/routers/partnerCampaignRouter.ts`, `customer-home/server/routers.ts`, `customer-home/client/src/pages/{AdminPartnerAnalytics,AdminPartnerCampaigns,AdminPartnerLeads}.tsx`, `customer-home/client/src/components/admin/{PartnerLeaderboard,ApplicantKanban,LinkQrGenerator}.tsx`, `partners-recruiting/client/src/pages/{Apply,CampaignLanding}.tsx`, `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && node scripts/check-artifacts.mjs M13 && npm run harness && cd ../partners-recruiting && npm run check`

---

## M14 — 심사·규정 (1차 P-D 원안, P5, P12)
**사실**: 1차가 `partnerOnboardingQuestCalc.ts`·`PartnerOnboardingQuestWidget.tsx`를 만들었으나 어디에도 안 붙였다.
**할 일**
1. P5 심사 `PartnerReviewPanel.tsx`(`AdminPartnerLeads` 상세): 체크리스트(신분 확인·계좌·교육 이수), 서류 업로드(R2, 관리자만 열람 URL), 승인/거절 사유 필수, 파트너 인박스 알림(M11). `server/db/partnerOnboarding.ts`. `PartnerOnboardingQuestWidget`을 이 패널에 배선(`partnerOnboardingQuestCalc` 사용).
2. P12 `server/db/partnerCompliance.ts`: 개인정보 처리 서약 동의 기록(버전·시각, `Apply.tsx`에 `privacyConsent` 체크 필수), 추천 코드 남용 감지(같은 sid·`ipHash`로 24h 내 신청 ≥ 5 → 플래그·보류), `ComplianceFlags.tsx`, 감사로그.
3. `partnerCompliance.test.ts`: 남용 임계값, 동의 버전.
4. 로케일 `partnerReview.*`, `compliance.*`.
**owns**: `customer-home/server/db/{partnerOnboarding,partnerCompliance,partnerLeads}.ts`, `customer-home/server/routers/partnerReviewRouter.ts`, `customer-home/server/routers.ts`, `customer-home/server/partnerCompliance.test.ts`, `customer-home/client/src/components/admin/{PartnerReviewPanel,ComplianceFlags}.tsx`, `customer-home/client/src/pages/AdminPartnerLeads.tsx`, `partners-recruiting/client/src/pages/Apply.tsx`, `customer-home/client/src/locales/*.json`
**verify**: `cd customer-home && npm test -- server/partnerCompliance.test.ts && node scripts/check-artifacts.mjs M14 && npm run harness && cd ../partners-recruiting && npm run check`

---

## 완료 후 보고
`_prod_batches/PROGRESS_ADMIN_2.md`(배치별 커밋 해시)와 각 `REPORT.md`. **push는 하지 않는다**(클로드 검수 후 사장님 승인). 보고서에 "완수"라고 쓰기 전에 `node scripts/check-artifacts.mjs <ID>`를 M1~M14 전부 다시 돌려 출력 전문을 붙인다.
