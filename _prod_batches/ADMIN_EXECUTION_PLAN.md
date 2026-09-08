# 코웨이 관리자·파트너스 고도화 — 전체 세부 실행 플랜 (Antigravity goal 모드용)

> 프로젝트: `C:/Users/cs376/안티그래비티/코웨이` (앱: `customer-home/`, 파트너스 앱: `partners-recruiting/`). 백엔드: Firestore(firebase-admin, 서버 경유만) + Supabase(보조·분석) + R2(자산). **외부 서비스(SMS·알림톡·슬랙·외부 LLM) 사용 금지.**
> 작성 2026-09-03. 근거: `ADMIN_MASTER_PLAN.md`(감사 결과·결정·추천 R1~R31, P1~P12).

## 0. 실행 규칙 (goal 모드에서 반드시)
1. **순서대로** A1 → A2 → A3 → B1 → C1 → C2 → D1 → D2 → D3 → E1 → E2 → F → P-A → P-B → P-C → P-D. 앞 배치가 완료 기준을 못 넘기면 다음으로 가지 않는다.
2. 배치마다 루프: 계약 읽기 → 구현 → `verify` 실행 → 통과하면 **소유 경로만** 커밋(`git add -A -- <owns>` 후 `git commit -m "<ID>: <한 줄>" -- <owns>`) → 루트 `_prod_batches/PROGRESS_ADMIN.md`에 `- [x] <ID> <커밋 해시> <시각>` 추가 → 다음 배치. `verify`가 **두 번** 실패하면 멈추고 보고.
3. 금지: `git push`, `--force`, 세컨드브레인(`C:/Users/cs376/second-brain`) 접근, 외부 API 신규 연동, 프로시저 등급 하향, 하네스 게이트 약화·삭제, 개인정보(전화·이메일·이름) 로그 출력.
4. 규정: **파일 200줄 초과 금지**(래칫 baseline보다 늘면 하네스 FAIL — 넘치면 분리), 신규 UI 문구는 8개 로케일(`ko,en,ms,th,id,vi,zh,ja`) 정적 키(관리자 화면은 ko 필수·나머지 ko 복사 허용), ESM 상대 import `.js` 확장자, 서버 검증은 zod, 실패는 삼키지 말고 `captureServerError`+`sync_failures`.
5. 하네스는 배치 끝에 한 번(`npm run harness`). 중간엔 대상 테스트만.
6. 각 배치 끝에 보고서 `_prod_batches/<ID>/REPORT.md`(변경 파일·줄 수, 테스트 출력, 하네스 마지막 6줄, 미완·판단 사항).

---

## A1 — 상담 컬렉션 일원화
`_prod_batches/A1-consultation-collection/PLAN.md` **그대로 실행**(별도 파일). 완료 기준: 게이트 "상담 컬렉션 리터럴 금지" PASS, 하네스 PASS.

---

## A2 — 등급 정합 + 세션 관리(R28)
**사실**: `routers/admin.ts:45` `listUsers`=president(agent 페이지 3곳이 호출). `crmActivitiesRouter.ts:11,17` 역할 검증 없음. `systemConfigs.ts:67` `save`=agent. `partnerAdmin.ts:57,63` approve/reject=super_admin(agent 페이지 호출). `admin.forceLogout`·`sessionVersion` 존재(G2a).
**할 일**
1. `admin.listAssignees`(agent): `{ id, name, role, status }`만 반환. agent 페이지(`AdminDashboard`, `AdminLeadDetailDrawer`, `AdminManualLeadModal`)는 이것을 쓴다. `listUsers`는 president 유지(`AdminUserApproval`만).
2. `crmActivities.list/add` → `firebaseAgentProcedure` + 상담이 존재하는지 확인.
3. `systemConfigs.save` → manager, `secret` 항목은 president. `AdminCustomers`의 설정 탭은 `RoleGate(minRole="manager")`.
4. 파트너 승인/거절 → `firebaseAdminProcedure`(manager). `AdminPartnerLeads`에서 agent에겐 버튼 숨김(`RoleGate`).
5. R28 내 세션 관리: 로그인 시 세션 문서 `users/{uid}/sessions/{sid}`(기기 UA 요약·마지막 활동·생성 시각). `admin.mySessions`(agent), `admin.revokeSession(sid)`(본인) → 해당 세션 무효(세션 JWT에 `sid` 포함, 검증 시 존재 확인). 화면: 관리자 프로필 메뉴 "내 세션".
6. `rbac.tier.test.ts` 확장(위 각 등급), `npm run harness`.
**owns**: `server/routers/{admin,crmActivitiesRouter,systemConfigs,partnerAdmin}.ts`, `server/_core/{sdk,trpc}.ts`, `server/db/admin.ts`, `server/db/sessions.ts`, `server/rbac.tier.test.ts`, `client/src/pages/{AdminCustomers,AdminPartnerLeads,AdminShell}.tsx`, `client/src/components/admin/{AdminLeadDetailDrawer,AdminManualLeadModal,MySessionsPanel}.tsx`, `client/src/pages/AdminDashboard.tsx`, locales
**verify**: `npm test -- server/rbac.tier.test.ts && npm run harness`

---

## A3 — 상담 생성 견고화 + 자동 배정 + 중복 리드 + 유입 경로 (결함6, R10, R5, R29)
**사실**: `routers/consultations.ts:111-117` 활동 기록이 try 밖. 자동 배정은 `db/crmDispatcher.ts` 수동. 출근 상태 `attendance.todayStatus`.
**할 일**
1. 활동 기록·알림·추천·동기화를 모두 try 안(실패 → `sync_failures`), 상담 생성은 항상 성공 응답.
2. R29 유입 경로: 클라이언트가 `source: { referrer, utm_source/medium/campaign, shareToken?, partnerCode?, cta?: "phone"|"kakao"|"form" }`를 상담 입력에 포함(zod 선택 필드), 문서에 저장, 리드 카드 배지 표시.
3. R5 중복 감지: 같은 정규화 전화번호로 30일 내 리드가 있으면 새 문서 대신 기존 문서에 `duplicateOf`·`reopenedAt` 기록 + 활동 "재신청" 추가, 응답은 기존 포털 토큰. 관리자 카드에 "재신청 n회".
4. R10 자동 배정: `systemConfigs.autoAssign = { enabled, mode: "roundRobin", onlyOnDuty: true }`. 신규 리드 생성 시 출근 상태(`attendance`)인 agent 중 오늘 배정 수 최소자에게 배정, 없으면 미배정 + 팀장 알림 문서. 배정 시 감사로그.
5. 테스트: 중복 30일 병합, 자동 배정 라운드로빈, 활동 실패 시에도 200.
**owns**: `server/routers/consultations.ts`, `server/db/{crmDispatcher,crm,syncFailures}.ts`, `server/db/autoAssign.ts`, `server/autoAssign.test.ts`, `server/consultations.idempotency.test.ts`, `client/src/hooks/useHomeDialogs.ts`, `client/src/lib/leadSource.ts`, `client/src/components/admin/AdminKanbanCRM.tsx`(배지만), locales
**verify**: `npm test -- server/autoAssign.test.ts server/consultations.idempotency.test.ts && npm run harness`

---

## B1 — 실시간 인입 코어 (결함7)
**사실**: 목록 폴링 15초(`AdminDashboard.tsx:16`, `AdminKanbanCRM.tsx:24`). 운영자 알림 생성됨(`consultations.ts:125-141`)·읽는 화면 없음·`adminOps.notifications`=manager.
**할 일**
1. 서버: `adminOps.consultationRequestsSince({ updatedAfter })`(agent, 변경분만), `adminOps.notifications`·`readNotification`·`readAllNotifications` → agent. 알림 대상: 배정자+manager 이상, 미배정이면 전원. 알림 문서에 `readBy: string[]`.
2. 훅 `useLeadInbox`: 탭 보임 3초·숨김 30초 폴링(`visibilitychange`), `since` 커서, 새 리드 diff → 이벤트.
3. 알림 UI: `NewLeadToast`(고객 이름 마스킹·채널·"열기"), 알림음(`public/sounds/new-lead.mp3`, 최초 사용자 클릭 후 활성, 설정 토글), 탭 제목 `(n) 신규 상담`, 브라우저 `Notification`(권한 요청 버튼, 허용 시 백그라운드 알림), `NotificationBell`(미읽음 배지·목록·읽음 처리). `AdminShell` 상단에 배치.
4. "내가 받기": 카드 버튼 → `consultationLocks.lock` + `updateConsultationRequest(assigneeId=me)` 한 번에(`adminOps.claimLead`).
5. SLA 타이머: 접수 후 미응대 30분 카드 빨강·툴팁, 4시간 초과 팀장 알림 문서(값은 `systemConfigs.sla`).
6. 테스트: since 커서, 알림 대상 계산, claimLead 원자성(락 실패 시 배정 안 함).
**owns**: `server/routers/{adminOps,consultationLocks}.ts`, `server/db/{notifications,crm}.ts`, `server/leadInbox.test.ts`, `client/src/hooks/{useLeadInbox,useNotificationBell,useNewLeadAlert}.ts`, `client/src/components/admin/{NotificationBell,NewLeadToast,ClaimLeadButton}.tsx`, `client/src/pages/{AdminShell,AdminDashboard}.tsx`, `client/src/components/admin/AdminKanbanCRM.tsx`, `client/public/sounds/**`, locales
**verify**: `npm test -- server/leadInbox.test.ts && npm run harness`

---

## C1 — 화면 정직화 + 승인 대기 + 온보딩 (결함8·9, R14, R24)
1. 목업(해피콜 위젯, AI 콜센터 보드): `client/src/demo/`로 이동, `RoleGate(minRole="developer")` 안에서만 렌더, 사이드 메뉴 항목도 developer만, "데모" 배지.
2. 승인 대기·거절 화면: 안내 문구, 관리자 연락처(`systemConfigs.contact`), "승인 요청 다시 보내기"(president 이상에게 알림 문서, 10분 쿨다운).
3. R24 온보딩: 승인 후 첫 로그인 체크리스트(프로필 이름, 브라우저 알림 허용, 알림음 허용, 근무 상태 설정) — `users.onboardingDone`.
**owns**: `client/src/demo/**`, `client/src/components/admin/AdminHappyCallQueueWidget.tsx`, `client/src/components/admin/callcenter/**`, `client/src/pages/{AdminCallCenter,AdminAuth,AdminShell,AdminDashboard}.tsx`, `client/src/components/admin/OnboardingChecklist.tsx`, `client/src/App.tsx`, `server/routers/admin.ts`(resendApproval·onboarding), locales
**verify**: `npm run harness`

---

## C2 — 상담원 실무 화면 (R3, R4, R6, R22)
1. R3 "오늘 할 일" 인박스 페이지(`/admin/inbox`, agent): 내 리드(신규·진행), SLA 임박, 오늘 콜백 예정, 미응답 3일. 기본 랜딩을 대시보드 대신 인박스로(agent만).
2. R4 콜백 예약: 리드에 `callbackAt`·`callbackNote`, 시간 도래 시 B1 알림 채널로 알림(폴링에서 감지), 완료/연기.
3. R6 상담 결과 템플릿: 활동 추가 시 체크리스트 폼(주거형태·관심 품목·예산·설치 가능 여부·다음 액션) → `metadataJson` 구조화 저장, 카드 요약 표시.
4. R22 통합 타임라인: 활동·상태 변경·알림·포털 열람(E1에서 채움)·배정 이력을 시간순 한 목록으로(`adminOps.leadTimeline`).
**owns**: `client/src/pages/AdminInbox.tsx`, `client/src/components/admin/{LeadTimeline,CallbackScheduler,ConsultResultForm}.tsx`, `client/src/components/admin/AdminLeadDetailDrawer.tsx`, `client/src/App.tsx`, `server/routers/adminOps.ts`, `server/db/{crm,crmActivities,timeline}.ts`, `server/timeline.test.ts`, locales
**verify**: `npm test -- server/timeline.test.ts && npm run harness`

---

## D1 — 팀장·운영 (R19, R20, R21, R12)
1. R19 검색·필터: 서버 `adminOps.searchLeads({ q, status[], assignee, from, to })`(정규화 전화번호·이름 prefix), 저장 필터(사용자별 `savedFilters`).
2. R20 일괄 작업: 다중 선택 → 배정·상태 변경·태그(manager), 감사로그 일괄.
3. R21 설정 화면: SLA(30분/4시간), 자동 배정 on/off·근무시간, 콜백 기본 간격 — `systemConfigs` 편집 UI(manager), 시크릿 항목 president.
4. R12 상태 위젯: 마지막 백업 시각(`backups` 메타 문서 — 백업 스크립트가 기록), `sync_failures` 건수·최근 5건, R2/Redis 설정 여부(`/api/health` 결과).
**owns**: `server/routers/{adminOps,systemConfigs}.ts`, `server/db/{crm,savedFilters}.ts`, `scripts/backupFirestore.mjs`(메타 기록만), `client/src/components/admin/{LeadSearchBar,BulkActionBar,SystemStatusWidget}.tsx`, `client/src/pages/{AdminCustomers,AdminOperationsMonitor}.tsx`, `client/src/components/admin/SystemConfigForm.tsx`, locales
**verify**: `npm run harness`

---

## D2 — 성과·분석 (R15, R18, R8, R11 인앱)
1. R15 전환 퍼널: 리드 상태 이력(`statusHistory`)로 접수→연락→방문→계약→설치 도달·이탈률, 기간 필터.
2. R18 상담원 성과: 처리 건수·평균 첫 응답 시간(접수→첫 활동)·전환율, MBO 페이지에 연결.
3. R8 파트너 귀속: 리드 카드·상세에 추천 파트너·코드·커미션 상태.
4. R11 주간 리포트 페이지(`/admin/reports`, manager): 접수·전환·SLA 준수율·상담원 순위, CSV 내보내기.
**owns**: `server/db/{analyticsLeads,statusHistory}.ts`, `server/routers/adminOps.ts`, `server/analyticsLeads.test.ts`, `client/src/pages/{AdminReports,AdminPlannerMbo}.tsx`, `client/src/components/admin/{FunnelChart,AgentPerformanceTable}.tsx`, `client/src/components/admin/AdminKanbanCRM.tsx`, locales
**verify**: `npm test -- server/analyticsLeads.test.ts && npm run harness`

---

## D3 — 방문자 행동 분석 R31 (고객용 + 파트너스용, 자체 구현)
1. 공통 스키마·SDK: `shared/analytics.ts`(이벤트 타입), 클라이언트 `client/src/lib/track.ts`: 익명 `sid`(localStorage, 30일), 배치 큐(5초/20건), `navigator.sendBeacon("/api/track")`, `visibilitychange`·`pagehide`로 체류 마감. 이벤트: `page_view`, `step`(housing_select/showroom/product_sheet/cart/consult_open/consult_submit), `scene_view{scene, dwellMs}`, `portal_open`, `cta_click{kind}`; 파트너스: `page_view`, `section_view{section, dwellMs}`, `apply_start`, `apply_submit`.
2. 서버(두 앱): `POST /api/track`(무인증, 본문 ≤ 32KB·≤ 50건, IP 해시만, UA 분류만) → Supabase `analytics_events(app, sid, ts, type, name, props jsonb, ua_class, ip_hash)`; Supabase 미설정 시 Firestore `analytics_events` 폴백. `analytics.summary({ app, from, to })`(manager): 일별 방문·세션·재방문, 퍼널 단계 도달·이탈률, 씬/섹션 체류 상위, 유입 경로(referrer·UTM·share·partner), 기기·언어. 결과 60초 캐시.
3. 관리자 화면 `AdminVisitorAnalytics`(`/admin/visitors`, manager): 앱 스위치, 방문 그래프, 퍼널 막대, 체류 히트리스트, 유입 표, 기기·언어 도넛(차트는 CSS/SVG 자체 구현 — recharts 제거됨).
4. 파트너스 앱(`partners-recruiting`)에 같은 `track.ts` 복사·연결(섹션 뷰·지원 단계). 개인정보 필드 수집 금지 검사 테스트.
**owns**: `customer-home/shared/analytics.ts`, `customer-home/client/src/lib/track.ts`, `customer-home/client/src/components/home/**`(이벤트 호출 삽입만), `customer-home/server/_core/app.ts`(라우트 1개), `customer-home/server/_core/track.ts`, `customer-home/server/db/analyticsEvents.ts`, `customer-home/server/routers/analytics.ts`, `customer-home/server/routers.ts`(라우터 등록), `customer-home/server/analytics.test.ts`, `customer-home/client/src/pages/AdminVisitorAnalytics.tsx`, `customer-home/client/src/components/admin/charts/**`, `customer-home/client/src/App.tsx`, `partners-recruiting/client/src/lib/track.ts`, `partners-recruiting/client/src/pages/**`(이벤트 호출), `partners-recruiting/server/**`(track 라우트), locales
**verify**: `cd customer-home && npm test -- server/analytics.test.ts && npm run harness && cd ../partners-recruiting && npm run check && npm test`

---

## E1 — 고객 루프 (R7, R17, R23, R30 포털형)
1. R17 포털 열람 추적: `portalLastAccessAt`(있음)에 더해 `portalEvents`(열람·견적 보기·일정 확인) → 타임라인·카드 표시.
2. R7 견적 재생성: 관리자에서 견적 항목 수정 → PDF 재생성(`pdfEstimateUtils` 재사용) → 포털 게시(`estimates` 서브컬렉션, 최신본 표시).
3. R23 일정: 설치·방문 일정(`appointments`), 캘린더 뷰(주간), iCal 내보내기(`/api/calendar.ics?token=` 관리자 토큰), 전날 알림(B1 채널).
4. R30 만족도 설문: 상담 완료 상태 전환 시 포털에 설문 카드(5점+한 줄), 결과 D2 리포트에.
**owns**: `server/db/{portalEvents,estimates,appointments,satisfaction}.ts`, `server/routers/{consultationPortal,adminOps}.ts`, `server/_core/app.ts`(ics 라우트), `server/appointments.test.ts`, `client/src/pages/CustomerPortal.tsx`, `client/src/components/portal/**`, `client/src/components/admin/{EstimateEditor,AppointmentCalendar}.tsx`, `client/src/lib/pdfEstimateUtils*.ts`, locales
**verify**: `npm test -- server/appointments.test.ts && npm run harness`

---

## E2 — 보안·규정 (R27, R25, R26, R9)
1. R27 2단계 인증(TOTP, 외부 없음): `otplib`(로컬 라이브러리) 등록(QR은 자체 SVG 생성)·검증, manager 이상 필수(첫 로그인 시 설정 강제), 백업 코드 8개. 세션 JWT에 `mfa:true` 없으면 manager 프로시저 거부.
2. R25 이상 징후: 감사로그 스트림에서 10분 내 번호 해제 ≥ 10건, 22~06시 접근, 실패 로그인 5회 → `security_alerts` + president 알림.
3. R26 보유기간: `systemConfigs.retentionDays`(기본 365) 경과 리드의 전화·이름 마스킹(`***`), 삭제 요청은 즉시. 관리자 진입 시 실행(G9b 방식) + 실행 이력.
4. R9 감사로그 뷰어 필터: 행위자·행위 종류(번호 해제·역할 변경·삭제)·기간, CSV.
**owns**: `server/_core/{mfa,trpc,sdk}.ts`, `server/db/{securityAlerts,retention,audit}.ts`, `server/routers/{admin,adminOps}.ts`, `server/mfa.test.ts`, `server/retention.test.ts`, `client/src/pages/{AdminAuth,AdminAuditLog}.tsx`, `client/src/components/admin/{MfaSetup,SecurityAlerts}.tsx`, `package.json`(otplib), locales
**verify**: `npm test -- server/mfa.test.ts server/retention.test.ts && npm run harness`

---

## F — 품질 (R13, G8b)
1. G8b: Pretendard·Plus Jakarta Sans self-host(woff2, OFL 파일 동봉), CDN `<link>` 제거, `preload`; WebP 변환(`sharp` devDependency 추가 허용) + `<picture>`.
2. R13 관리자 모바일: 375px에서 인박스·칸반·리드 상세·알림이 동작(가로 스크롤·44px 터치), Playwright 없이 수동 체크리스트 `docs/qa/admin-mobile.md`.
3. 데모 모드 잔재·미사용 코드 정리(`ponytail` 관점, 삭제 목록 보고).
**owns**: `client/index.html`, `client/public/fonts/**`, `client/public/assets/**/*.webp`, `scripts/convert-webp.mjs`, `client/src/components/home/1an/SceneImage.tsx`, `client/src/pages/Admin*.tsx`(반응형 CSS만), `client/src/index.css`, `docs/qa/**`, `package.json`
**verify**: `npm run build && node scripts/check-bundle-size.mjs && node scripts/check-public-artifacts.mjs && npm run harness`

---

## P-A — 파트너 셀프 포털 (P1, P6, P11)
**사실**: 파트너스 앱 라우트 `/`, `/strength`, `/tools`, `/customer`, `/campaign/:slug`, `/survey`, `/apply`. 파트너 코드·30일 귀속·정산 산식·메시지 큐는 customer-home 서버에 있음.
1. 파트너 인증(외부 없음): 승인된 파트너에게 **포털 토큰 링크**(`/partner/p/:token`, 90일, 재발급 가능) — 관리자에서 발급·복사. 토큰으로 `partnerPortal.me`.
2. P1 화면: 내 추천 리드(상태·접수일, 고객 개인정보 마스킹), 이번 달 예상 커미션·확정 정산 이력(P-B 연동), 내 추천 코드·공유 링크·QR(SVG 자체 생성).
3. P6 인박스: 관리자 공지·템플릿 메시지를 파트너 포털 인박스로(`partnerMessages`), 읽음 확인, 관리자 메시지 큐의 "발송"이 인박스 전달로 동작.
4. P11 자료실: 관리자 업로드(R2) 자료 목록·열람 로그(`partnerDocViews`).
**owns**: `customer-home/server/routers/partnerPortal.ts`, `customer-home/server/routers.ts`, `customer-home/server/db/{partnerPortal,partnerMessaging,partnerDocs}.ts`, `customer-home/server/partnerPortal.test.ts`, `customer-home/client/src/pages/AdminPartnerMessages.tsx`, `customer-home/client/src/components/admin/PartnerTokenIssuer.tsx`, `partners-recruiting/client/src/pages/partner/**`, `partners-recruiting/client/src/App.tsx`, `partners-recruiting/server/**`(프록시 라우트), locales
**verify**: `cd customer-home && npm test -- server/partnerPortal.test.ts && npm run harness && cd ../partners-recruiting && npm run check`

---

## P-B — 정산·규칙 (P2, P3, P7)
1. P2 정산 워크플로: 월 단위 `settlements/{yyyy-mm}` — 마감(집계 스냅샷) → 확정(manager) → 지급 완료(president) → 이력; 파트너별 명세·이의 제기(파트너 포털에서, 사유·상태); 정산서 PDF(기존 PDF 유틸 재사용). 기존 CSV 내보내기는 유지.
2. P3 규칙: `partnerSettings.commission = { tiers: [{ name, rate, minLeads }], monthlyBonus }` 편집 UI(president), 산식 `computeReferralPayout`가 등급별 요율 적용(테스트 확장).
3. P7 귀속 분쟁: 같은 고객(정규화 전화) 30일 내 두 파트너 코드 → 규칙(`first`|`last`, 설정) 적용 + `attributionDisputes` 기록 + 팀장 판정 화면(재귀속·감사로그).
**owns**: `customer-home/server/db/{partnerSettlements,partnerReferrals,partnerSettings}.ts`, `customer-home/server/routers/partnerAdmin.ts`, `customer-home/server/partnerSettlement.test.ts`, `customer-home/shared/referralPayout*.ts`, `customer-home/client/src/pages/{AdminReferralPerformance,AdminPartnerSiteSettings}.tsx`, `customer-home/client/src/components/admin/{SettlementBoard,AttributionDisputes}.tsx`, `partners-recruiting/client/src/pages/partner/**`(명세·이의), locales
**verify**: `cd customer-home && npm test -- server/partnerSettlement.test.ts && npm run harness`

---

## P-C — 성과·모집 (P4, P8, P9, P10)
1. P4 링크·QR 생성기: 캠페인·채널별 UTM 자동 부여, D3 이벤트에 `partnerCode`·`utm` 연결.
2. P8 리더보드·월간 리포트(인앱, manager) + 30일 무활동 파트너 목록·재활성 체크.
3. P9 캠페인 slug별 전환율(D3 데이터로): 방문→지원 시작→제출.
4. P10 지원서: 미완성 이어하기(localStorage), 지원 상태 파이프라인(접수→면접→계약, 관리자 칸반), 퍼널 수치.
**owns**: `customer-home/server/db/{partnerLeads,partnerAnalytics,partnerCampaigns}.ts`, `customer-home/server/routers/partnerAdmin.ts`, `customer-home/client/src/pages/{AdminPartnerAnalytics,AdminPartnerCampaigns,AdminPartnerLeads}.tsx`, `customer-home/client/src/components/admin/{PartnerLeaderboard,ApplicantKanban,LinkQrGenerator}.tsx`, `partners-recruiting/client/src/pages/{Apply,CampaignLanding}.tsx`, locales
**verify**: `cd customer-home && npm run harness && cd ../partners-recruiting && npm run check`

---

## P-D — 심사·규정 (P5, P12)
1. P5 온보딩 심사: 체크리스트(신분 확인·계좌·교육 이수), 서류 업로드(R2, 관리자만 열람), 승인/거절 사유 필수, 파트너 인박스 알림.
2. P12 규정: 개인정보 처리 서약 동의 기록(버전·시각), 추천 코드 남용 감지(같은 sid·IP 해시로 24h 내 신청 ≥ 5 → 플래그·보류), 감사로그.
**owns**: `customer-home/server/db/{partnerOnboarding,partnerCompliance}.ts`, `customer-home/server/routers/partnerAdmin.ts`, `customer-home/server/partnerCompliance.test.ts`, `customer-home/client/src/components/admin/{PartnerReviewPanel,ComplianceFlags}.tsx`, `customer-home/client/src/pages/AdminPartnerLeads.tsx`, `partners-recruiting/client/src/pages/Apply.tsx`(서약 동의), locales
**verify**: `cd customer-home && npm test -- server/partnerCompliance.test.ts && npm run harness`

---

## 완료 후 보고
`_prod_batches/PROGRESS_ADMIN.md`(배치별 커밋 해시)와 각 `REPORT.md`. push는 하지 않는다(클로드 검수 후 사장님 승인).
