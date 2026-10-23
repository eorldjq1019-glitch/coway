---
intent: PL-RP2 — 사장님 10-23 C안("어느 메뉴든 상담원·팀장·지점장에게 켜고 끔, 대표·개발자는 항상 전부, 개발자는 절대 막히면 안 됨, 편집은 대표·개발자만") 2단계 = 서버 tRPC 차단·허용. RP1(main 81aef79)은 화면만 막아서 메뉴를 꺼도 그 직급의 서버 호출이 통과한다. 정적 지도(경로→메뉴) + 빌더 안 게이트 하나로 서버도 같은 권한표를 따르게 한다. 코덱스 r1 반려 반영 — 운영 설정 8개 메뉴는 대표 전용으로 잠금(A안, 사장님 확인 대기), 지점 검사 없이 지점 데이터를 다루는 것과 화면 안 직급 가드 때문에 못 쓰는 것은 펼치지 않는다. 같이 — 사장님 10-23 결정 '추천인 실적 & 정산'(partnerReferrals) 기본값에서 상담원 잠금. RP1·RP2 는 함께 배포한다.
risk: high
owns:
  - customer-home/shared/menuProcedureMap.ts
  - customer-home/server/_core/menuGate.ts
  - customer-home/server/_core/menuGate.test.ts
  - customer-home/server/_core/menuProcedureMap.test.ts
  - customer-home/server/menuGate.router.test.ts
  - customer-home/server/_core/trpc.ts
  - customer-home/shared/roleMenuPerms.ts
  - customer-home/shared/roleMenuPerms.test.ts
  - customer-home/server/db/roleMenuPerms.test.ts
  - customer-home/server/routers/roleMenuPermsRouter.ts
  - customer-home/server/routers/roleMenuPermsRouter.test.ts
  - customer-home/client/src/pages/AdminRoleMenuPerms.tsx
  - customer-home/client/src/pages/AdminRoleMenuPerms.test.tsx
  - customer-home/client/src/locales/ko.json
  - customer-home/client/src/lib/adminNavGroups.ts
  - customer-home/client/src/lib/adminNavGroups.test.ts
  - customer-home/scripts/check-rbac-parity.mjs
  - customer-home/client/src/lib/adminHelp/screens/operations.ts
  - customer-home/server/admin.approval.test.ts
  - customer-home/server/authMe.infraError.test.ts
  - customer-home/server/branch.isolation.routers.test.ts
  - customer-home/server/branch.isolation.routers2.test.ts
  - customer-home/server/branch.isolation.routers3.test.ts
  - customer-home/server/branch.isolation.routers4.test.ts
  - customer-home/server/branch.isolation.routers5.test.ts
  - customer-home/server/branch.isolation.routers6.test.ts
  - customer-home/server/branch.isolation.test.ts
  - customer-home/server/catalog.concurrency.test.ts
  - customer-home/server/crm.chubby.test.ts
  - customer-home/server/crmList.branch.test.ts
  - customer-home/server/idor.test.ts
  - customer-home/server/leadListMask.test.ts
  - customer-home/server/leadSearch.test.ts
  - customer-home/server/partner.auto-code.test.ts
  - customer-home/server/partner.portal.isolation.test.ts
  - customer-home/server/rbac.tier.test.ts
  - customer-home/server/sec2.branchLeak.test.ts
  - customer-home/server/staffAccountGuards.test.ts
  - customer-home/server/timeline.test.ts
  - _prod_batches/REPORT_PL-RP2.md
owns_source: 클로드 확인(main 81aef79, deep-reasoner 조사·스크래치 스크립트, 코덱스 r1 반려 반영) — 빌더 server/_core/trpc.ts(188줄) agentProcedure :103-110(목록 :105, 문구 :106), managerProcedure :112-119, branchManagerProcedure :121-128(쓰는 프로시저 0개), 별칭 :130-131, presidentProcedure :144-151, branchScopedProcedure = agentProcedure.use(지점 범위) :169-186, MFA 우회가 이미 opts.path 를 씀 :81-82 / tRPC 설치 11.18.0, 미들웨어 인자 path 문자열(node_modules/@trpc/server/dist/unstable-core-do-not-import.d-BdVSvUCr.d.mts:329-333), createCaller 는 그 caller 를 만든 라우터 기준 점 경로(tracked-DWInO6EQ.mjs:297-321) → appRouter.createCaller 와 HTTP(server/_core/app.ts:157-158)는 "auditLogs.list" 같은 전체 경로, 하위 라우터 caller 는 "list" / 권한표 shared/roleMenuPerms.ts(92줄) FIELD_STAFF_MENU_ROLES :24, MENU_DEFAULT_MIN_ROLE :27-46(partnerReferrals agent :36), normalizeGrants :63-80, canAccessMenu :82-92 / server/db/roleMenuPerms.ts getRoleMenuGrants :36-69(60초 캐시, 1.5초 타임아웃, 실패 시 전부 false+degraded·캐시 안 함), 저장 :78-140 은 normalizeGrants 결과를 저장, menuGrantsForRole :142-149 는 canAccessMenu 사용 / 저장 라우터 server/routers/roleMenuPermsRouter.ts(67줄) save :41-66(degraded 검사 :50-56) / 설정 화면 client/src/pages/AdminRoleMenuPerms.tsx(163줄) handleToggle :38-50, 저장 :57-64, 안내 상자 :99-101, 행·스위치 :141-151, 시험 AdminRoleMenuPerms.test.tsx requiredKeys :76-104, 스위치 54개 :106-111, 첫 스위치(dashboard 상담원) 토글 :113-116 / ko.json 평면 키, roleMenuPerms.superAdminNotice :1818, menus.auditLogs "감사 로그" :1851, roles.agent "상담원" :1831 / 대표 전용 메뉴를 현장 직급에 켜는 기존 시험 server/db/roleMenuPerms.test.ts:95·110·117, server/routers/roleMenuPermsRouter.test.ts:104·115 / 서버 문구 관례 = 서버 코드의 한국어 상수 export(server/_core/errorFormat.ts:3-4, server/db/assignableGuard.ts:6), zod 실패 BAD_REQUEST 는 운영에서 일반 문구로 바뀌고 TRPCError 문구는 유지(errorFormat.ts:45-50) / 도움말은 adminHelp/screens/*.ts 한국어 원문(렌더러 AdminHelpButton.tsx 에 i18n 없음), '/role-permissions' 도움말이 AdminRoleMenuPerms.tsx 를 해시(operations.ts:145-147) / i18n 게이트 scripts/check-i18n.mjs 코드→사전 누락 허용 0, 관리자 TSX 한글 1999 대비 기준 2073, 다른 언어 누락은 경고만 / 화면 안 직급 가드 AdminOpsDashboard.tsx:161-166 안쪽 AdminProtected minRole manager, AdminPartnerHub.tsx:17-23·36-41 탭 전부 팀장 이상, 숨은 경로 AdminApp.tsx:84-89, AdminReferralPerformance.tsx:23·68-80 승인·정산 카드는 대표 이상, PartnerRewardHistory.tsx:28·61 확정 취소는 팀장 이상(이력 보기는 PerformanceRow.tsx:148 가드 없음), AdminProductCatalog.tsx:155 직급 없는 AdminProtected, 가격 변경은 서버가 대표만(server/db/catalog.ts:80-88) / 지점 검사 없는 지점 데이터 partnerAdmin.notifications(server/db/partnerAnalytics.ts:150 직급별 알림·지점 필터 없음, 내용은 파트너 심사 결과 partnerOnboarding.ts:53-54), readNotification(:159 아무 id 읽음 처리), updateMessageJob(partnerMessaging.ts:174 id 로 상태 변경, 목록 messageQueue 는 지점 유출 때문에 대표 전용 server/sec2.branchLeak.test.ts) / 전사 공통이라 펼침 campaigns 컬렉션(partnerContent.ts:106 지점 칸 없음), 리뷰 작성자 마스킹(shared/storeTypes.ts:61), 카탈로그·배너·성장 규칙, partnerHistory 는 스스로 지점 검사(rewardSettlementRouter.ts:105-117) / 지도 출처 appRouter._def.procedures 348개를 미들웨어 동일성으로 빌더 판정 + AdminApp.tsx 라우트 페이지 esbuild import 그래프(adminPreload.ts 제외) + 호출 정규식 / 시험 환경 vitest.setup.ts:43-45 Firestore 에뮬레이터 주소 고정, 선례 server/branch.isolation.test.ts:14 / HTTP 시험 cacheHeaders.test.ts·uploadBodyLimit.test.ts 는 로그인 전에 끝나 게이트에 닿지 않아 owns 제외 / vitest 4.1.11.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-RP2 — 직급별 메뉴 권한 2단계(서버 tRPC 차단·허용) · 코덱스 r1 반영본

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 한글은 파일 편집 도구로(셸 금지), 커밋 전 `git diff` 에 `??` 없는지 확인.
2. **실패하는 시험 먼저**(각 항목: 시험 작성 → 실행해 실패 확인 → 구현 → 통과). 200줄 규칙(새 파일 포함, 시험 파일도 200줄 이하 — 이미 200줄인 server/db/roleMenuPerms.test.ts 는 줄 수를 늘리지 마라). 커밋 항목별 `feat(coway): PL-RP2-<번호> …` + REPORT(verify 원문 끝 40줄).
3. 하네스·vitest 는 포그라운드로 끝까지.
4. **부록 A·B 의 목록은 검토본이다. 한 글자도 바꾸지 말고 그대로 옮겨라**(정렬·추가·삭제·"정리" 금지). 시험이 지도 때문에 깨지면 지도를 고치지 말고 멈추고 REPORT 에 적는다.
5. owns 밖 시험이 `MENU_OFF_ERR_MSG`·`MENU_DEGRADED_ERR_MSG`·`PRESIDENT_ONLY_SAVE_ERR_MSG` 문구나 대표 전용 잠금으로 새로 깨지면 고치지 말고 멈추고, 파일·시험 이름을 REPORT 에 적고 끝낸다.

## 판정 규칙(왜 이렇게 — 바꾸지 마라)
- 현장 3직급 = `agent`·`manager`·`branch_manager`. 대표(`president`)·개발자(`super_admin`, "developer" 는 requireFirebaseUser 에서 이미 super_admin 으로 바뀜)·승인 대기 등은 **지금과 똑같이 빌더 직급 목록으로만** 판정하고 권한표를 읽지 않는다 → 개발자는 권한표가 깨져도 절대 막히지 않는다.
- **대표 전용 8메뉴**(overview·branches·approvals·system·pricingRules·legal·marketingConsents·auditLogs = `MENU_DEFAULT_MIN_ROLE` 이 president 인 것, A안 — 사장님 확인 대기): 현장 3직급에게 **켤 수 없다**. 저장은 BAD_REQUEST·쓰기 0, 저장값이 true 여도 `normalizeGrants`·`canAccessMenu` 가 false, 설정 화면은 "대표 전용" 잠금 표시, 두 지도 어디에도 이 메뉴가 없다(그 화면들의 프로시저는 빌더 판정 그대로 = 대표·개발자만).
- **정확한 규칙**(경로 p, 호출 직급 r, 빌더 직급 목록 L):
  0. r 이 현장 3직급이 아니거나 p 가 두 지도 어디에도 없으면 → 지금과 같다(r ∈ L 이면 허용, 아니면 빌더 문구로 FORBIDDEN). 권한표를 읽지 않는다.
  1. **r ∉ L(빌더 목록 밖 현장 직급)** → EXPAND[p] 메뉴 중 하나라도 r 에게 켜져 있으면 허용, 아니면 빌더 문구로 FORBIDDEN. RESTRICT[p] 는 보지 않는다. EXPAND[p] 가 없으면 권한표를 읽지 않고 FORBIDDEN.
  2. **r ∈ L(빌더 목록 안 현장 직급)** → EXPAND[p] ∪ RESTRICT[p] 메뉴가 전부 꺼져 있으면 FORBIDDEN(`MENU_OFF_ERR_MSG`, 권한표 조회 실패면 `MENU_DEGRADED_ERR_MSG`), 하나라도 켜져 있으면 빌더 판정(= 허용).
- 두 지도는 **겹치지 않는다**(시험 1-3). `reward.approve`·`reward.reject` 는 RESTRICT 에만 `[dashboard, inbox, customers, partnerReferrals]` → 상담원은 어느 메뉴를 켜도 승인·반려 못 함(빌더 문구, 권한표 안 읽음), 팀장·지점장은 네 메뉴가 전부 꺼졌을 때만 막힘(시험 2-6).
- 지도 정의:
  - RESTRICT[p] = p 를 부르는 화면의 메뉴(대표 전용 8개 제외, 화면 안 직급 가드와 무관). 빌더 안 직급에만 작용 → 메뉴를 끄면 서버도 막힌다.
  - EXPAND[p] = **팀장 등급(managerProcedure) 프로시저 중**, 메뉴를 켠 상담원이 그 화면에서 실제로 쓸 수 있고(화면 안 직급 가드 없음) 전사 공통 설정이거나 스스로 지점 범위를 거는 것 20개. 값은 기본 팀장 메뉴(storeSite·products·growth·partnerReferrals)뿐.
  - 상담원 등급(agent·branchScoped) 프로시저는 빌더가 이미 현장 3직급을 받아 펼칠 것이 없으므로 전부 RESTRICT(펼침과 동작 동일).
- 지점 범위·리드 접근 검사는 그대로 산다: 게이트는 **빌더의 직급 목록 한 줄만** 대신한다. branchScopedProcedure 지점 범위(trpc.ts:169-186), 프로시저 안 `assertLeadAccess*`·`resolveBranchScope`·인라인 직급 검사(예: admin.ts:26-27, catalog.ts:80-88 가격 변경 대표 전용)는 게이트 뒤에서 그대로 돈다.
- 기본 권한표에서 동작이 바뀌는 것은 **상담원 8개뿐**(부록 B `DEFAULT_CHANGE`, 시험 1-7 전수): 사장님 결정 추천인 잠금 2개(partnerAdmin.referralCodes·referralPerformance) + 화면이 이미 팀장 이상인 '세컨드잡 운영' 전용 6개(partnerAdmin.leads·analytics·advancedAnalytics, promoLink.counts·create·list). **정정(codex r2)**: 이 중 analytics·advancedAnalytics·promoLink 3개는 이미 프로시저 안 `MANAGER_PLUS` 검사로 상담원이 막혀 있어(partnerAdmin.ts:96-101, promoLinkRouter.ts:24·69·84) **실제로 새로 막히는 것은 referralCodes·referralPerformance·leads 3개**다. 시험 1-7 은 게이트 판정 기준이라 8개 그대로 두되, 따로 시험 1-7b 를 추가한다 — 실제 라우터(appRouter.createCaller)로 상담원이 위 5개를 부르면 RP2 전에도 후에도 FORBIDDEN(기존 차단 유지), referralCodes·referralPerformance·leads 는 RP2 후에만 FORBIDDEN·부수효과 0.
- 거부 문구: 규칙 0·1 은 빌더의 원래 문구(기존 시험의 문구 단언이 그대로 산다), 규칙 2 는 `MENU_OFF_ERR_MSG`/`MENU_DEGRADED_ERR_MSG`. 서버 문구는 저장소 관례대로 **서버 코드의 한국어 상수 export**(`*_ERR_MSG`, errorFormat.ts:3-4·assignableGuard.ts:6 와 같은 방식), 화면 문구는 **ko.json 키**, 도움말은 저장소 관례대로 adminHelp/screens/*.ts 원문(check-admin-help 게이트 대상).
- 경로를 아는 법(tRPC v11): 미들웨어 인자 `path`. 운영 HTTP 와 `appRouter.createCaller` 는 "auditLogs.list" 같은 전체 경로라 지도에 걸린다. 하위 라우터 caller(`auditLogsRouter.createCaller`)는 "list" 라 지도에 안 걸린다 → 기존 하위 라우터 시험은 영향 없음, **새 시험은 반드시 appRouter.createCaller 로**.
- 버린 대안: (1) 프로시저마다 `.meta({menu})` — 라우터 40여 개 수정, 하위 라우터 시험 전부 걸림. (2) 빌더 교체(예: referralPerformance → managerProcedure) — "아무 메뉴나 켜면 허용"을 표현 못 함. (3) 지도 하나(EXPAND 만) — 메뉴를 꺼도 같은 화면의 삭제·팀장 기능이 서버에서 열림. (4) vitest.setup.ts 전역 목 — RP1 자기 시험까지 덮음. (5) 대표 전용 메뉴 펼침 — 그 화면 프로시저는 지점 구분 없는 전사 자료(감사 로그·마케팅 동의자·가격·문구)를 주거나 조직을 바꾼다(adminOps.create/updateOrganizationUnit 은 지점 검사 없음) — 코덱스 r1 반려. (6) 화면 안 직급 가드 뒤의 프로시저까지 펼침 — 화면은 막는데 API 만 열린다(최소 권한 위반). (7) 대표 전용 저장 거부를 zod refine 으로 — 운영에서 문구가 "입력값을 확인해 주세요." 로 바뀐다(errorFormat.ts:45-50).

## 코덱스 r1 반영 — 펼침(EXPAND)에서 뺀 것(목록 고정, 부록 A·B 에 반영됨)
- (가) **대표 전용 8메뉴 프로시저 25개 → 지도에서 제거**(빌더 판정 그대로, 현장 직급은 메뉴를 켜도 못 씀 — 켜는 것 자체가 막힘): adminOps.createOrganizationUnit, adminOps.updateOrganizationUnit, auditLogs.list, legal.getForAdmin, legal.listVersions, legal.update, marketingConsents.list, marketingConsents.optOut, officialPriceAdmin.applyItems, officialPriceAdmin.dismiss, officialPriceAdmin.pending, overview.summary, partnerAdmin.saveCommission, partnerAdmin.settings, pricingRollback.restoreProductPrice, pricingRules.history.product, pricingRules.history.rules, pricingRules.save, pricingRules.specialCodeStats, pricingRules.specialCodes.create, pricingRules.specialCodes.list, systemConfigs.list, systemConfigs.save, systemConfigs.saveIntakeSchema, systemConfigs.saveMany. 같이 adminOps.consultationRequests·adminOpsMetrics.getLiveMetrics 값에서 "overview" 제거.
- (나) **지점 검사 없이 지점 데이터를 다루는 팀장 등급 3개 → RESTRICT [partnerHub]**: partnerAdmin.notifications(지점 필터 없는 파트너 심사 알림 — partnerAnalytics.ts:150, partnerOnboarding.ts:53-54), partnerAdmin.readNotification(아무 알림 id 읽음 처리 — :159), partnerAdmin.updateMessageJob(발송 작업 id 로 상태 변경, 목록은 지점 유출 때문에 대표 전용 — partnerMessaging.ts:174, sec2.branchLeak.test.ts).
- (다) **화면 안 직급 가드 때문에 상담원이 못 쓰는 팀장 등급 16개 → RESTRICT**(펼치면 API 만 열림): opsDashboard.summary(안쪽 `<AdminProtected minRole="manager">` AdminOpsDashboard.tsx:163) / partnerAdmin.campaigns·content·setCampaignEnabled·templates·upsertCampaign·upsertContent·upsertTemplate, partnerCampaign.leaderboard(탭 전부 팀장 이상 AdminPartnerHub.tsx:17-23, 숨은 경로 minRole manager AdminApp.tsx:84-89) / partnerSettlement.commissionTable·listForMonth, reward.approve·listPending·reject, rewardSettlement.monthSummary(대표 이상 카드 AdminReferralPerformance.tsx:68-80), rewardSettlement.cancelConfirmed(팀장 이상 버튼 PartnerRewardHistory.tsx:28·61).
- (라) **상담원 등급 68개 → RESTRICT**(빌더가 이미 현장 3직급을 받으므로 동작 동일).
- 남긴 EXPAND 20개: 카탈로그·배너·카테고리·리뷰(작성자 마스킹)·이미지 올리기·성장 규칙 19개(전사 공통, 가격 변경은 서버가 대표만) + rewardSettlement.partnerHistory(다른 지점 회원 거부 rewardSettlementRouter.ts:105-117).
- 결과로 남는 화면 문제(RP3 후보, 이번엔 안 고침): 상담원에게 '운영 대시보드'·'세컨드잡 운영'을 켜면 메뉴는 보이지만 화면 안쪽 가드가 막는다(서버도 막음 — 둘이 일치). 화면 가드를 메뉴 기준으로 바꾸는 계약에서 EXPAND 로 올린다.

## 할 일
1. **추천인 실적 & 정산 기본 잠금**(사장님 10-23).
   - 시험 먼저: shared/roleMenuPerms.test.ts:39-40 `agentMenus` 에서 `"partnerReferrals"` 를 빼고 주석을 "agent minRole 4개" 로, :46-47 `managerMenus` 끝에 `"partnerReferrals"` 를 넣고 주석을 "manager minRole 6개" 로. server/db/roleMenuPerms.test.ts:190 주석 "agent는 기본 4개만 true", :196 을 `expect(agentGrants.partnerReferrals).toBe(false);` 로. client/src/lib/adminNavGroups.test.ts:19 제목에서 ", 추천인 실적 & 정산" 을 지우고 :31 `"추천인 실적 & 정산",` 줄 삭제, 같은 파일에 새 `it`: '추천인 실적 & 정산' 항목의 `minRole === "manager"` 이고 `menuId === "partnerReferrals"`. 실행해 실패 확인.
   - 구현: shared/roleMenuPerms.ts:36 → `partnerReferrals: "manager", // 사장님 10-23: 상담원 기본 잠금`. client/src/lib/adminNavGroups.ts:60 의 `minRole: "agent"` → `minRole: "manager"`(다른 글자 그대로).
   - scripts/check-rbac-parity.mjs: :24 `"/admin/partner-leads": ["partnerAdmin.leads"]` → `["partnerAdmin.leadDetail"]`, :25 `"/admin/partner-referrals": ["partnerAdmin.referrals"]` → `["partnerAdmin.referralPerformance"]`, :42 `"partnerAdmin.leads": "agent", "partnerAdmin.referrals": "agent",` → `"partnerAdmin.leadDetail": "agent", "partnerAdmin.referralPerformance": "manager",`(앞의 `"partnerAdmin.analytics": "manager",` 그대로). 이유: 화면이 manager 가 되면 옛 표("referrals" — 실제로 없는 프로시저, agent)로는 :138 위반이 나고, 기본 권한표에서 두 프로시저의 실효 등급이 바뀐다.
   - 확인: 세 시험 통과, `node scripts/check-rbac-parity.mjs` PASS.
2. **대표 전용 8메뉴 잠금**(코덱스 r1 [상], A안).
   - 시험 먼저:
     - shared/roleMenuPerms.test.ts 끝에 `describe("PL-RP2 대표 전용 8메뉴")`: (a) `PRESIDENT_ONLY_MENUS` 가 `["overview", "branches", "approvals", "system", "pricingRules", "legal", "marketingConsents", "auditLogs"]` 와 같다(toEqual) (b) `normalizeGrants({ auditLogs: { agent: true, manager: true, branch_manager: true }, inbox: { agent: true } })` → auditLogs 세 칸 false, inbox.agent true (c) 8메뉴 세 칸이 전부 true 인 객체를 직접 만들어(normalizeGrants 거치지 않음) `canAccessMenu(현장 3직급, 8메뉴, 그 객체)` 24칸 전부 false, 같은 객체로 president·super_admin·"developer" 는 8메뉴 전부 true (d) `defaultGrants()` 의 8메뉴 24칸 false.
     - server/routers/roleMenuPermsRouter.test.ts: :104 `updatedGrants.auditLogs.agent = true;` → `updatedGrants.insights.agent = true;`, :115 `expect(adminGet.grants.auditLogs.agent).toBe(true);` → `expect(adminGet.grants.insights.agent).toBe(true);`. 새 `it` 2개: ① 대표가 8메뉴 × 3직급 각각 그 한 칸만 true 인 grants 로 save(24회, expectedVersion 0) → 매번 `rejects.toMatchObject({ code: "BAD_REQUEST", message: PRESIDENT_ONLY_SAVE_ERR_MSG })`, 끝난 뒤 `expect(mockDocs.size).toBe(0)`(문서·감사 쓰기 0) ② `mockDocs.set("systemConfigs/roleMenuPermissions", { grants: { ...defaultGrants(), auditLogs: { agent: true, manager: true, branch_manager: true } }, version: 3 })` 뒤 대표 `roleMenuPerms.get()` → `grants.auditLogs` 세 칸 false, `version === 3`.
     - server/db/roleMenuPerms.test.ts(줄 수 그대로): :95 `newGrants.auditLogs.agent = true; // agent에게 감사로그 허용` → `newGrants.insights.agent = true; // agent에게 운영 대시보드 허용`, :110 `doc.grants.auditLogs.agent` → `doc.grants.insights.agent`, :117 `"auditLogs.agent:false->true"` → `"insights.agent:false->true"`.
     - client/src/pages/AdminRoleMenuPerms.test.tsx: requiredKeys 에 `"roleMenuPerms.presidentOnly"`, `"roleMenuPerms.presidentOnlyNotice"` 추가. 새 `it`: `mockGetData.grants` = `defaultGrants()` 에서 `auditLogs.agent` 만 true 로 바꾼 객체(서버 정규화를 우회한 값) → 렌더 → 스위치 54개 중 `(s as HTMLButtonElement).disabled` 인 것 24개, `getAllByText("대표 전용")` 8개, `getByRole("switch", { name: "감사 로그 상담원" })` 의 `aria-checked` 가 "false", 그 스위치 클릭 뒤 저장 → `savedPayloads[0].grants` 의 8메뉴 24칸 전부 false. 실행해 실패 확인.
   - 구현:
     - shared/roleMenuPerms.ts: `MENU_DEFAULT_MIN_ROLE` 정의 바로 아래에
```ts
// 코덱스 r1·A안(사장님 확인 대기): 운영 설정 8개 메뉴는 현장 3직급에게 켤 수 없다 — 저장값이 true 여도 false.
export const PRESIDENT_ONLY_MENUS: readonly MenuId[] = MENU_IDS.filter((id) => MENU_DEFAULT_MIN_ROLE[id] === "president");
```
       `normalizeGrants` 루프 안 `result[id] = {` 앞에 `const locked = PRESIDENT_ONLY_MENUS.includes(id);`, 세 칸을 `agent: !locked && row?.agent === true,` / `manager: !locked && row?.manager === true,` / `branch_manager: !locked && row?.branch_manager === true,` 로. `canAccessMenu` 의 `if (r !== "agent" && r !== "manager" && r !== "branch_manager") return false;` 바로 다음 줄에 `if (PRESIDENT_ONLY_MENUS.includes(menuId as MenuId)) return false;`.
     - server/routers/roleMenuPermsRouter.ts: import 에 `import { PRESIDENT_ONLY_MENUS, FIELD_STAFF_MENU_ROLES } from "../../shared/roleMenuPerms.js";`, import 다음 줄에 `export const PRESIDENT_ONLY_SAVE_ERR_MSG = "운영 설정 8개 메뉴(대표 전용)는 상담원·팀장·지점장에게 켤 수 없습니다.";`, `save` 의 `.mutation(async ({ input, ctx }) => {` 바로 다음(degraded 조회보다 먼저):
```ts
      if (PRESIDENT_ONLY_MENUS.some((m) => FIELD_STAFF_MENU_ROLES.some((r) => input.grants[m][r]))) {
        throw new TRPCError({ code: "BAD_REQUEST", message: PRESIDENT_ONLY_SAVE_ERR_MSG });
      }
```
     - client/src/pages/AdminRoleMenuPerms.tsx(≤200줄): `@shared/roleMenuPerms` import 에 `normalizeGrants`, `PRESIDENT_ONLY_MENUS` 추가. 컴포넌트 안(useState 들 아래) `const isLocked = (id: MenuId) => PRESIDENT_ONLY_MENUS.includes(id);`. handleToggle 첫 줄을 `if (isDegraded || !grants || isLocked(menuId)) return;` 로. handleSave 의 mutateAsync 인자 `grants,` → `grants: normalizeGrants(grants),`. 안내 상자(:99-101)의 superAdminNotice 줄 다음에 `<div className="mt-1 text-xs">{t("roleMenuPerms.presidentOnlyNotice", { defaultValue: "운영 설정 8개 메뉴는 대표 전용이라 상담원·팀장·지점장에게 켤 수 없습니다." })}</div>`. 메뉴 이름 칸(:142)의 이름 뒤에 `{isLocked(meta.id) && <span className="ml-2 text-xs text-muted-foreground">{t("roleMenuPerms.presidentOnly", { defaultValue: "대표 전용" })}</span>}`. Switch 를 `checked={!isLocked(meta.id) && activeGrants[meta.id]?.[role] === true}`, `disabled={isDegraded || isSaving || isLocked(meta.id)}` 로.
     - client/src/locales/ko.json:1818 `"roleMenuPerms.superAdminNotice": …,` 줄 바로 다음에 두 줄(쉼표 유지, BOM 금지, 다른 언어 파일은 건드리지 마라 — check-i18n 은 다른 언어 누락을 경고만 한다):
       `  "roleMenuPerms.presidentOnly": "대표 전용",`
       `  "roleMenuPerms.presidentOnlyNotice": "운영 설정 8개 메뉴는 대표 전용이라 상담원·팀장·지점장에게 켤 수 없습니다.",`
     - 손대지 마라: server/db/roleMenuPerms.ts(정규화가 shared 에서 바뀌므로 저장·조회·menuGrantsForRole 이 자동으로 false), client/src/components/admin/AdminNavAccordion.rp1.test.tsx·client/src/pages/AdminRoleGate.test.tsx(서버가 준 menuGrants 를 그대로 따르는 화면 단위 시험이라 그대로 둔다).
   - 확인: 네 시험 파일 통과, `node scripts/check-i18n.mjs` 의 코드→사전 누락 0건.
3. **지도 + 무결성·드리프트 시험**.
   - 시험 먼저 server/_core/menuProcedureMap.test.ts(아래 "시험 1" 의 1~6) 작성·실패 확인.
   - shared/menuProcedureMap.ts 를 **부록 A 그대로** 만든다(≈135줄). tsc 가 MenuId 오타를 잡으면 부록 A 와 글자를 다시 대조한다(지도 내용 변경 금지).
4. **게이트 함수**.
   - 시험 먼저 server/_core/menuGate.test.ts(아래 "시험 2") + menuProcedureMap.test.ts 에 "시험 1-7 기본동등" 추가, 실패 확인.
   - server/_core/menuGate.ts 를 아래 원문 그대로(규칙 0·1·2 가 주석 번호와 1:1):
```ts
import { TRPCError } from "@trpc/server";
import { canAccessMenu, FIELD_STAFF_MENU_ROLES, type MenuId } from "../../shared/roleMenuPerms.js";
import { MENU_EXPAND_PROCEDURES, MENU_RESTRICT_PROCEDURES } from "../../shared/menuProcedureMap.js";
import { getRoleMenuGrants } from "../db/roleMenuPerms.js";

export const MENU_OFF_ERR_MSG = "직급별 메뉴 권한에서 꺼진 메뉴의 기능입니다. 대표에게 요청하세요.";
export const MENU_DEGRADED_ERR_MSG = "메뉴 권한표를 불러오지 못해 잠시 막았습니다. 잠시 후 다시 시도하세요.";

const FIELD_ROLES: readonly string[] = FIELD_STAFF_MENU_ROLES;
const NONE: readonly MenuId[] = [];

function menusOf(map: Readonly<Record<string, readonly MenuId[]>>, path: string): readonly MenuId[] {
  return Object.hasOwn(map, path) ? map[path] : NONE;
}

function deny(message: string): never {
  throw new TRPCError({ code: "FORBIDDEN", message });
}

// PL-RP2: 빌더(agent·manager·branchManager·president)의 직급 목록 판정을 대신한다.
export async function enforceRole(path: string, role: string | undefined, allowed: readonly string[], message: string): Promise<void> {
  const r = role ?? "";
  const inBuilder = allowed.includes(r);
  const expand = menusOf(MENU_EXPAND_PROCEDURES, path);
  const gated = [...expand, ...menusOf(MENU_RESTRICT_PROCEDURES, path)];
  // 0. 현장 3직급이 아니거나 지도에 없는 경로: 지금과 같다(권한표를 읽지 않는다).
  if (!FIELD_ROLES.includes(r) || gated.length === 0) {
    if (!inBuilder) deny(message);
    return;
  }
  // 1. 빌더 목록 밖 현장 직급: EXPAND 메뉴 중 하나라도 켜져 있으면 허용, 아니면 빌더 문구로 거부(RESTRICT 는 보지 않는다).
  if (!inBuilder) {
    if (expand.length === 0) deny(message);
    const { grants } = await getRoleMenuGrants();
    if (!expand.some((m) => canAccessMenu(r, m, grants))) deny(message);
    return;
  }
  // 2. 빌더 목록 안 현장 직급: EXPAND ∪ RESTRICT 메뉴가 전부 꺼져 있으면 거부, 하나라도 켜져 있으면 빌더 판정(허용).
  const { grants, degraded } = await getRoleMenuGrants();
  if (!gated.some((m) => canAccessMenu(r, m, grants))) deny(degraded ? MENU_DEGRADED_ERR_MSG : MENU_OFF_ERR_MSG);
}
```
5. **빌더 배선 + 기존 시험 목**.
   - 시험 먼저 server/menuGate.router.test.ts(아래 "시험 3") 작성·실패 확인.
   - trpc.ts: import 묶음 끝에 `import { enforceRole } from "./menuGate.js";`. 아래 4개 빌더의 `t.middleware(async ({ ctx, next }) => { if (![...].includes(ctx.user?.role ?? "")) { throw ... } return next(); })` 본문을 각각 다음 한 줄 + `return next();` 로 바꾼다(인자에 `path` 추가). 목록·문구는 지금 것 그대로:
     - agentProcedure: `async ({ ctx, next, path }) => { await enforceRole(path, ctx.user?.role, ["agent", "manager", "branch_manager", "president", "super_admin"], "승인 대기 중입니다."); return next(); }`
     - managerProcedure: `… ["manager", "branch_manager", "president", "super_admin"], \`팀장 이상의 권한이 필요합니다. (${NOT_ADMIN_ERR_MSG})\` …`
     - branchManagerProcedure: `… ["branch_manager", "president", "super_admin"], "지점장 이상의 권한이 필요합니다." …`
     - presidentProcedure: `… ["president", "super_admin"], "사장님(대표) 이상의 권한이 필요합니다." …`
     - hqEditorProcedure·developerProcedure·superAdminProcedure·branchScopedProcedure·requireUser·requireFirebaseUser 는 건드리지 마라(branchScoped 는 agentProcedure 를 물려받아 자동 적용). trpc.ts 에 "developer" 글자·`normalizeRole(` 를 새로 쓰지 마라(trpc.noDeveloperLiteral.test.ts). 결과 줄 수 ≈181. menuGate.ts 는 trpc.ts 를 import 하지 않는다(순환 금지).
   - 기존 시험 21개(owns 의 server/admin.approval.test.ts ~ server/timeline.test.ts): 이 파일들은 appRouter 로 지도 경로를 현장 직급으로 부르는데 Firestore 목이 권한표 문서를 못 준다(목 없으면 에뮬레이터 1.5초 → degraded → 거부, 또는 "FORBIDDEN 이면 통과" 단언이 **엉뚱한 이유로** 통과). 각 파일의 최상위(describe 밖) 마지막 `vi.mock(...)` 호출 바로 뒤에 아래 블록을 넣는다(21개 모두 최상위 vi.mock 이 1개 이상 있다. 단언·다른 줄 수정 금지, `vi` import 가 없으면 vitest import 에 추가). 기본 권한표 = 지금 동작이므로 시험 의미가 그대로다. `vi.fn` 을 쓰지 마라(restoreAllMocks 영향 방지):
```ts
vi.mock("./db/roleMenuPerms.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db/roleMenuPerms.js")>();
  const { defaultGrants } = await import("../shared/roleMenuPerms.js");
  return { ...actual, getRoleMenuGrants: async () => ({ grants: defaultGrants(), version: 0, degraded: false }) };
});
```
   - 전체 `npx vitest run --testTimeout=20000` 통과(공통 규칙 5 적용).
6. **도움말·보고**.
   - 항목 2 에서 AdminRoleMenuPerms.tsx 가 바뀌었으므로 `MSYS_NO_PATHCONV=1 node scripts/admin-help-hash.mjs /role-permissions` 의 출력으로 client/src/lib/adminHelp/screens/operations.ts 의 "/role-permissions" `sourceHash` 를 바꾸고 `reviewedAt` 을 작업한 날(KST)로.
   - 같은 항목 `cautions` 끝(현재 2개 뒤)에 4줄 추가:
     - `{ text: "저장한 권한은 서버에 최대 1분 안에 반영됩니다. 이미 열린 화면은 새로고침해야 메뉴가 바뀝니다.", minRole: "president" },`
     - `{ text: "운영 설정 8개 메뉴는 대표 전용이라 상담원·팀장·지점장에게 켤 수 없습니다.", minRole: "president" },`
     - `{ text: "추천인 실적 & 정산은 기본값에서 상담원에게 꺼져 있습니다. 켜면 실적 표와 보상 이력 보기만 열리고, 승인·정산 기능은 상담원에게 열리지 않습니다.", minRole: "president" },`
     - `{ text: "운영 대시보드·세컨드잡 운영은 화면 안에서 팀장 이상만 쓰도록 되어 있어 상담원에게 켜도 아직 열리지 않습니다.", minRole: "president" },`
   - _prod_batches/REPORT_PL-RP2.md: 바뀐 파일 목록, 지도 개수(EXPAND 20·RESTRICT 104, 겹침 0), r1 에서 뺀 것 (가)25·(나)3·(다)16·(라)68, 기본값 변화 8개, 대표 전용 8메뉴 잠금(A안 — 사장님 확인 대기, 다른 안이면 후속 계약), 반영 지연(서버 인스턴스마다 60초 캐시 — 저장한 인스턴스만 즉시, 나머지 최대 1분), 화면 안 가드 문제(운영 대시보드·세컨드잡 운영은 상담원에게 켜도 안 열림 — RP3 후보), 새 관리자 화면 호출을 붙이면 지도 또는 `REVIEWED_UNMAPPED` 에 넣어야 드리프트 시험이 통과한다는 점, 배포 전 레인 facts(check-role-ux 등 — 상담원 메뉴가 4개로 줄었다) 재실행 필요, verify 원문 끝 40줄.

### 시험 1 — server/_core/menuProcedureMap.test.ts (≤200줄)
- 맨 위(다른 import 보다 먼저):
```ts
const h = vi.hoisted(() => ({ grants: null as unknown }));
vi.mock("../db/roleMenuPerms.js", async (orig) => ({ ...(await orig<Record<string, unknown>>()), getRoleMenuGrants: async () => ({ grants: h.grants, version: 0, degraded: false }) }));
```
  그다음 `appRouter`(../routers.js), `* as T`(./trpc.js), 두 지도, `MENU_IDS`·`MENU_DEFAULT_MIN_ROLE`·`PRESIDENT_ONLY_MENUS`·`defaultGrants`(../../shared/roleMenuPerms.js), `ROLE_RANK`(../../shared/roles.js), node:fs·node:path·node:url. 항목 4 에서 `enforceRole`(./menuGate.js) 추가.
- 빌더 등급 판정(그대로):
```ts
const BUILDERS: Array<[unknown, number]> = [
  [T.branchScopedProcedure, 1], [T.agentProcedure, 1], [T.managerProcedure, 2], [T.branchManagerProcedure, 3], [T.presidentProcedure, 4],
];
function levelOf(p: string): number | null {
  const mws: unknown[] = (appRouter as any)._def.procedures[p]?._def?.middlewares ?? [];
  for (const [b, lv] of BUILDERS) {
    const bm: unknown[] = (b as any)._def.middlewares;
    if (mws.length >= bm.length && bm.every((m, i) => mws[i] === m)) return lv;
  }
  return null;
}
const ALLOWED_BY_LEVEL: Record<number, readonly string[]> = {
  1: ["agent", "manager", "branch_manager", "president", "super_admin"], 2: ["manager", "branch_manager", "president", "super_admin"],
  3: ["branch_manager", "president", "super_admin"], 4: ["president", "super_admin"],
};
```
- 부록 B 의 `SHELL`·`NEVER_EXPAND`·`HELD_BACK`·`DEFAULT_CHANGE`·`REVIEWED_UNMAPPED` 를 이 파일에 그대로 상수로 둔다.
- `it` 목록(위반은 배열로 모아 `toEqual([])`):
  1. EXPAND·RESTRICT 키와 부록 B 다섯 목록의 모든 경로가 `appRouter._def.procedures` 에 있다.
  2. 두 지도의 모든 값은 비어 있지 않은 배열, 원소는 `MENU_IDS` 안, 배열 안 중복 없음, `PRESIDENT_ONLY_MENUS` 원소 없음.
  3. 모든 키의 `levelOf !== null`, EXPAND 키는 `levelOf === 2`, RESTRICT 키는 `levelOf <= 2`(대표 등급은 지도에 없다), 두 지도 키 겹침 없음.
  4. EXPAND 의 모든 메뉴는 `MENU_DEFAULT_MIN_ROLE[m] === "manager"`.
  5. 제외: SHELL 은 두 지도 어디에도 없음, NEVER_EXPAND 는 EXPAND 에 없음, HELD_BACK 은 전부 RESTRICT 키이고 EXPAND 에 없음, DEFAULT_CHANGE 는 전부 RESTRICT 키, `roleMenuPerms.get`·`roleMenuPerms.save` 는 두 지도에 없음.
  6. 드리프트: `client/src` 아래(`fs.readdirSync(dir, { recursive: true })`) 이름이 `.ts`·`.tsx` 로 끝나고 `.test.` 이 없는 파일을 읽어 아래 두 정규식의 1번 그룹에서 `?` 를 지운 경로를 모은다. 그중 `appRouter._def.procedures` 에 있고 `levelOf` 가 1·2·3 인 경로는 전부 EXPAND ∪ RESTRICT ∪ REVIEWED_UNMAPPED 안에 있어야 한다(대표 등급 경로는 규칙상 지도 밖). REVIEWED_UNMAPPED 와 두 지도는 겹치지 않는다.
```ts
const CALL_RES = [
  /\b(?:trpc|trpcAny)\??\.([A-Za-z]+(?:\??\.[A-Za-z]+)+?)\??\.use(?:Query|Mutation|InfiniteQuery|SuspenseQuery)\b/g,
  /\butils\.([A-Za-z]+(?:\.[A-Za-z]+)+?)(?:\s+as\s+any\))?\??\.(?:fetch|prefetch|ensureData)\b/g,
];
```
  7. (항목 4) 기본동등: `h.grants = defaultGrants()`. 두 지도의 모든 키 × `["agent","manager","branch_manager"]` 에 대해 `expected = ROLE_RANK[role] >= levelOf(key) && !(role === "agent" && DEFAULT_CHANGE.includes(key))`, `ok = await enforceRole(key, role, ALLOWED_BY_LEVEL[lv], "B").then(() => true, () => false)`. 다른 것만 `${key}:${role}` 로 모아 `toEqual([])`.

### 시험 2 — server/_core/menuGate.test.ts (≤200줄, appRouter import 하지 마라)
- 목(그대로): `const h = vi.hoisted(() => ({ grants: null as unknown, degraded: false, reads: 0 }));` + `vi.mock("../db/roleMenuPerms.js", () => ({ getRoleMenuGrants: async () => { h.reads += 1; return { grants: h.grants, version: h.degraded ? null : 0, degraded: h.degraded }; } }));`. `beforeEach`: `h.grants = normalizeGrants(null); h.degraded = false; h.reads = 0;`. 도우미 `grantsWith(on: Array<[MenuId, "agent"|"manager"|"branch_manager"]>, base = normalizeGrants(null))` = `structuredClone(base)` 에 해당 칸만 true. 직급 목록 상수 AGENT·MGR·PRES 는 시험 1 의 ALLOWED_BY_LEVEL 1·2·4 와 같게.
- 메뉴별 대표 경로 `[메뉴, 경로, 등급, 지도]`(먼저 그 지도의 값이 정확히 `[메뉴]` 이고 다른 지도에 없는지 단언):
  `dashboard attendance.listAgentsWithStatus 1 RESTRICT` / `inbox leadInbox.processCancel 1 RESTRICT` / `customers leadSearch.listFilters 1 RESTRICT` / `insights opsDashboard.summary 2 RESTRICT` / `storeSite storeAdmin.bannerList 2 EXPAND` / `products products.upsert 2 EXPAND` / `growth growthRules.updatePromotionRule 2 EXPAND` / `partnerLeads partnerAdmin.leadDetail 1 RESTRICT` / `partnerReferrals rewardSettlement.partnerHistory 2 EXPAND` / `partnerHub partnerAdmin.content 2 RESTRICT`.
- `it` 목록(거부는 `rejects.toMatchObject({ code: "FORBIDDEN", message: … })`):
  1. 10개 × 현장 3직급: (메뉴, 직급)만 켬 → EXPAND 는 세 직급 모두 resolve, RESTRICT 는 `ROLE_RANK[직급] >= 등급` 이면 resolve 아니면 `"B"`. 전부 끔 → `ROLE_RANK[직급] >= 등급` 이면 `MENU_OFF_ERR_MSG`, 아니면 `"B"`.
  2. 대표·super_admin: 전부 꺼진 권한표로 `leadInbox.list`(AGENT)·`products.upsert`(MGR) resolve, `h.reads === 0`.
  3. `pending` + `leadInbox.list`(AGENT, 문구 "승인 대기 중입니다.") → 그 문구로 reject, reads 0.
  4. 지도 밖 `products.reorder`(MGR): manager 는 전부 꺼져도 resolve, agent 는 `"B"`, reads 0.
  5. 대표 전용: 8메뉴 세 칸이 전부 true 인 객체를 `h.grants` 에 직접 넣고 manager `auditLogs.list`(PRES)·branch_manager `systemConfigs.list`(PRES) → `"B"`, reads 0.
  6. `reward.approve`(MGR, RESTRICT 4메뉴, EXPAND 에 없음 단언): agent partnerReferrals 켬 → `"B"` 이고 reads 0 / manager partnerReferrals 만 켬 → resolve / manager inbox 만 켬 → resolve / manager 전부 끔 → `MENU_OFF_ERR_MSG`.
  7. RESTRICT 팀장 등급 `storeAdmin.bannerDelete`(MGR): manager storeSite 끔 → `MENU_OFF_ERR_MSG`, 켬 → resolve, agent storeSite 켬 → `"B"` 이고 reads 0.
  8. degraded(`h.degraded = true`, 전부 false): agent `leadInbox.list`(AGENT) → `MENU_DEGRADED_ERR_MSG`, agent `products.upsert`(MGR) → `"B"`, manager `products.upsert` → `MENU_DEGRADED_ERR_MSG`, president `products.upsert` → resolve 이고 reads 0.
  9. 기본 권한표(`defaultGrants()`): agent `partnerAdmin.referralPerformance`(AGENT) → `MENU_OFF_ERR_MSG`, manager → resolve, agent `promoLink.create`(AGENT) → `MENU_OFF_ERR_MSG`, agent `leadInbox.list` → resolve, agent `products.upsert` → `"B"`, `grantsWith([["products","agent"]], defaultGrants())` 이면 agent `products.upsert` → resolve.

### 시험 3 — server/menuGate.router.test.ts (≤200줄, 배선 확인 — 반드시 `appRouter.createCaller`)
- 목(그대로):
```ts
const h = vi.hoisted(() => ({ grants: null as unknown, degraded: false, reads: 0 }));
const fx = vi.hoisted(() => {
  const d = { writes: 0, leadReads: 0, bannerDeletes: 0, bannerLists: 0, historyCalls: 0, perfArgs: [] as unknown[], partnerDocs: new Map<string, { branchId: string }>() };
  const q = (name: string): any => ({
    doc: (id: string) => ({ get: async () => ({ exists: name === "referralCodes" && d.partnerDocs.has(id), data: () => d.partnerDocs.get(id) }) }),
    where: () => q(name), orderBy: () => q(name), limit: () => q(name), get: async () => ({ empty: true, docs: [], size: 0 }),
  });
  return { d, q };
});
vi.mock("./_core/firestore.js", () => ({ firestore: { collection: (name: string) => fx.q(name), runTransaction: async () => { throw new Error("no transaction in menuGate.router.test"); } } }));
vi.mock("./db/roleMenuPerms.js", async (orig) => ({ ...(await orig<Record<string, unknown>>()), getRoleMenuGrants: async () => { h.reads += 1; return { grants: h.grants, version: h.degraded ? null : 0, degraded: h.degraded }; } }));
vi.mock("./db/rewardLedger.js", async (orig) => ({ ...(await orig<Record<string, unknown>>()), approveReward: async () => { fx.d.writes += 1; return {}; }, rejectReward: async () => { fx.d.writes += 1; return {}; } }));
vi.mock("./db/crm.js", async (orig) => ({ ...(await orig<Record<string, unknown>>()), getConsultationRequestById: async (id: string) => { fx.d.leadReads += 1; return { id, branchId: "bundang", assignedAgentId: "op-other" }; } }));
vi.mock("./db/storeBanners.js", async (orig) => ({ ...(await orig<Record<string, unknown>>()), listBanners: async () => { fx.d.bannerLists += 1; return []; }, deleteBanner: async () => { fx.d.bannerDeletes += 1; return { success: true }; } }));
vi.mock("./db/rewardHistory.js", async (orig) => ({ ...(await orig<Record<string, unknown>>()), partnerRewardHistory: async () => { fx.d.historyCalls += 1; return []; } }));
vi.mock("./db/admin.js", async (orig) => ({ ...(await orig<Record<string, unknown>>()), listAuditLogs: async () => [] }));
vi.mock("./db/referralPerformanceCalc.js", async (orig) => ({ ...(await orig<Record<string, unknown>>()), getReferralPerformanceData: async (a: unknown) => { fx.d.perfArgs.push(a); return { items: [] }; } }));
```
- caller: `appRouter.createCaller({ user, req: { headers: {} }, res: {} } as any)`. 사용자 `agent = { id: "u-ag", openId: "op-ag", role: "agent", branchId: "gangnam" }`, `manager`(role manager, gangnam), `president`(branchId 없음). `beforeEach`: `h.grants = defaultGrants(); h.degraded = false; h.reads = 0;` 그리고 fx.d 숫자 0·배열 비움·`partnerDocs` 를 `P-BD → { branchId: "bundang" }`, `P-GN → { branchId: "gangnam" }` 로 다시 채움.
- `it` 목록:
  1. 제한: agent, 기본값에서 dashboard·inbox·customers·partnerLeads 의 agent 칸만 끔 → `leadInbox.list({})` → `MENU_OFF_ERR_MSG`.
  2. 대표 전용은 펼치지 않음(r1 — 예전 "팀장에게 감사 로그 켜면 통과" 를 반대로 단언): `h.grants` = 기본값을 복제해 `auditLogs.manager = true` 로 바꾼 객체 → manager `auditLogs.list({ limit: 10 })` → "사장님(대표) 이상의 권한이 필요합니다." 이고 `h.reads === 0`. president → resolve(`[]`).
  3. 펼침: agent + `storeSite.agent` 켬 → `storeAdmin.bannerList()` resolve 이고 `fx.d.bannerLists === 1`. 기본값(꺼짐)이면 "팀장 이상의 권한이 필요합니다" 를 포함한 문구로 reject, bannerLists 0.
  4. RESTRICT 는 직급을 올리지 않음 + 부수효과 0: agent + `storeSite.agent` 켬 → `storeAdmin.bannerDelete({ id: "b1" })` → "팀장 이상의 권한이 필요합니다" 포함 문구, `fx.d.bannerDeletes === 0`. manager + `storeSite.manager` 끔 → `MENU_OFF_ERR_MSG`, bannerDeletes 0.
  5. 펼쳐도 지점 범위 유지: agent(gangnam) + `partnerReferrals.agent` 켬 → `rewardSettlement.partnerHistory({ partnerId: "P-BD", months: ["2026-10"] })` → FORBIDDEN "다른 지점 회원의 실적은 조회할 수 없습니다." 이고 `historyCalls === 0`. `partnerId: "P-GN"` → resolve 이고 historyCalls 1. 기본값(꺼짐)이면 "팀장 이상의 권한이 필요합니다" 포함 문구.
  6. branchScoped 지점 필터 유지: agent + `partnerReferrals.agent` 켬 → `partnerAdmin.referralPerformance({})` resolve 이고 `fx.d.perfArgs[0]` 이 `{ branchScope: { kind: "only", ids: ["gangnam"] }, userRole: "agent" }` 를 포함(`toMatchObject`). 기본값이면 `MENU_OFF_ERR_MSG` 이고 perfArgs 비어 있음(사장님 잠금).
  7. reward.approve(두 지도 정리 결과): agent + `partnerReferrals.agent` 켬 → `reward.approve({ consultationId: "c-bd", track: "contract" })` → "팀장 이상의 권한이 필요합니다" 포함 문구, `leadReads === 0`, `writes === 0`. manager(gangnam) 기본값 → 게이트 통과 뒤 리드 접근 검사로 FORBIDDEN "다른 지점의 상담 건입니다.", `leadReads === 1`, `writes === 0`. manager `normalizeGrants(null)`(전부 끔) → `MENU_OFF_ERR_MSG`, `leadReads === 0`, `writes === 0`.
  8. degraded(`h.degraded = true`, `h.grants = normalizeGrants(null)`): agent `leadInbox.list({})` → `MENU_DEGRADED_ERR_MSG`. president `storeAdmin.bannerList()` resolve 이고 `h.reads === 0`.
  9. 지도 밖: agent `products.reorder({ items: [{ id: "p1", sortOrder: 1 }] })` → "팀장 이상의 권한이 필요합니다" 포함 문구, `h.reads === 0`.

## 하지 마라 / 해도 된다
- 하지 마라: 부록 A·B 내용 변경·재정렬(시험이 깨지면 멈추고 보고), 대표 전용 8메뉴를 지도·권한표에 되살리기, 대표 전용 저장 거부를 zod refine 으로 하기, 빌더 거부 문구 변경, enforceRole 에 `isTest()`·환경·호출 스택 분기, `typeof` 대체 경로, server/db/roleMenuPerms.ts(캐시·저장) 수정, 다른 언어 locale 파일 수정, 프로시저 빌더 교체(예: referralPerformance → managerProcedure), hqEditor·developer·superAdmin 빌더에 게이트, 화면 안 버튼·탭 가드 변경(AdminOpsDashboard·AdminPartnerHub 포함 — RP3), AdminNavAccordion.rp1.test.tsx·AdminRoleGate.test.tsx 수정, 기존 시험 단언 삭제·약화, owns 밖 시험에 목 추가, 하위 라우터 caller 로 새 시험 쓰기.
- 해도 된다: 새 파일 5개, 지정 21개 시험 파일에 목 블록 추가(필요하면 `vi` import 추가), 시험 제목을 새 사실로 고치기, 시험 파일 안 도우미 함수.

## 부록 A — customer-home/shared/menuProcedureMap.ts 전체(그대로 옮긴다)
```ts
// PL-RP2 서버 메뉴 게이트 지도(사람이 검토한 정적 목록, 코덱스 r1 반영). 키 = appRouter 전체 경로("leadInbox.list"), 값 = 메뉴.
// RESTRICT: 그 프로시저를 부르는 화면의 메뉴. 빌더 직급 목록 안의 현장 직급은 값 메뉴(EXPAND 포함)가 전부 꺼지면 거부, 하나라도 켜지면 빌더 판정.
// EXPAND  : 팀장 등급 프로시저 중 메뉴를 켠 상담원이 그 화면에서 실제로 쓰는 것만. 빌더 목록 밖 현장 직급은 값 메뉴가 하나라도 켜지면 허용.
// 대표 전용 8메뉴(PRESIDENT_ONLY_MENUS)는 어디에도 없다. 두 지도에 없는 경로와 대표·개발자·승인 대기는 지금과 같다.
// 관리자 화면에 새 호출을 붙이면 여기나 server/_core/menuProcedureMap.test.ts 의 REVIEWED_UNMAPPED 에 넣어야 드리프트 시험이 통과한다.
import type { MenuId } from "./roleMenuPerms.js";

type MenuList = readonly MenuId[];
const LEAD: MenuList = ["dashboard", "inbox", "customers"];
const LEAD_P: MenuList = ["dashboard", "inbox", "customers", "partnerLeads"];

export const MENU_EXPAND_PROCEDURES: Readonly<Record<string, MenuList>> = {
  "adminAssets.upload": ["storeSite", "products"],
  "adminOps.adminCompatibilityRules": ["growth"],
  "adminOps.createCompatibilityRule": ["growth"],
  "adminOps.createPromotionRule": ["growth"],
  "adminOps.promotionRules": ["growth"],
  "growthRules.setCompatibilityActive": ["growth"],
  "growthRules.setPromotionProducts": ["growth"],
  "growthRules.setPromotionStatus": ["growth"],
  "growthRules.updateCompatibilityRule": ["growth"],
  "growthRules.updatePromotionRule": ["growth"],
  "products.upsert": ["products"],
  "rewardSettlement.partnerHistory": ["partnerReferrals"],
  "storeAdmin.bannerList": ["storeSite"],
  "storeAdmin.bannerReorder": ["storeSite"],
  "storeAdmin.bannerUpsert": ["storeSite"],
  "storeAdmin.categoryList": ["storeSite", "products"],
  "storeAdmin.categoryReorder": ["storeSite"],
  "storeAdmin.categoryUpsert": ["storeSite"],
  "storeAdmin.reviewList": ["storeSite"],
  "storeAdmin.reviewModerate": ["storeSite"],
};

export const MENU_RESTRICT_PROCEDURES: Readonly<Record<string, MenuList>> = {
  "admin.listAssignees": LEAD,
  "adminOps.acknowledgeOperationNote": ["dashboard"],
  "adminOps.addOperationNote": ["dashboard"],
  "adminOps.consultationRequests": LEAD,
  "adminOps.createManualConsultation": ["dashboard", "customers"],
  "adminOps.deleteOperationNote": ["dashboard"],
  "adminOps.findByPhone": ["dashboard", "customers"],
  "adminOps.leadDetail": LEAD,
  "adminOps.operationNotes": ["dashboard"],
  "adminOps.unmaskConsultationPhone": LEAD_P,
  "adminOps.updateConsultationRequest": LEAD,
  "adminOps.updateOperationNote": ["dashboard"],
  "adminOpsMetrics.getLiveMetrics": ["dashboard"],
  "appointments.create": LEAD,
  "appointments.issueCalendarToken": LEAD,
  "appointments.list": LEAD,
  "appointments.saveEstimate": LEAD,
  "attendance.listAgentsWithStatus": ["dashboard"],
  "consultationLocks.forceUnlockConsultation": LEAD,
  "consultationLocks.heartbeatLock": LEAD,
  "consultationLocks.lockConsultation": LEAD,
  "consultationLocks.unlockConsultation": LEAD,
  "consultationPortal.confirmReissue": LEAD,
  "consultationPortal.getReissueStatus": LEAD,
  "crmActivities.add": LEAD,
  "crmActivities.list": LEAD,
  "crmActivities.releaseLock": LEAD,
  "crmDispatcher.autoAssign": LEAD,
  "crmDispatcher.prepareSmsTemplate": LEAD,
  "intake.confirmHqTransferred": LEAD,
  "intake.getPacketByConsultationId": LEAD,
  "intake.getSensitiveRetentionDays": LEAD,
  "intake.logSensitiveCopy": LEAD,
  "intake.revealSensitive": LEAD,
  "intake.submitToHq": LEAD,
  "intake.updateHqStage": LEAD,
  "leadInbox.claimLead": ["dashboard", "customers", "partnerLeads"],
  "leadInbox.latestChange": LEAD_P,
  "leadInbox.list": LEAD_P,
  "leadInbox.processCancel": ["inbox"],
  "leadInbox.processDeletion": ["inbox"],
  "leadInbox.updateStage": LEAD_P,
  "leadSearch.bulkUpdate": ["customers"],
  "leadSearch.deleteFilter": ["customers"],
  "leadSearch.listFilters": ["customers"],
  "leadSearch.saveFilter": ["customers"],
  "leadSearch.searchLeads": LEAD,
  "leadTimeline.scheduleCallback": LEAD,
  "opsDashboard.summary": ["insights"],
  "partnerAdmin.activePortalTokens": ["partnerLeads"],
  "partnerAdmin.addLeadNote": ["partnerLeads"],
  "partnerAdmin.advancedAnalytics": ["partnerHub"],
  "partnerAdmin.analytics": ["partnerHub"],
  "partnerAdmin.approvePartner": ["partnerLeads"],
  "partnerAdmin.bankAccountView": ["partnerLeads"],
  "partnerAdmin.campaigns": ["partnerHub"],
  "partnerAdmin.content": ["partnerHub"],
  "partnerAdmin.leadDetail": ["partnerLeads"],
  "partnerAdmin.leads": ["partnerHub"],
  "partnerAdmin.markPortalLinkSent": ["partnerLeads"],
  "partnerAdmin.notifications": ["partnerHub"],
  "partnerAdmin.readNotification": ["partnerHub"],
  "partnerAdmin.referralCodes": ["partnerReferrals", "partnerHub"],
  "partnerAdmin.referralPerformance": ["partnerReferrals"],
  "partnerAdmin.rejectPartner": ["partnerLeads"],
  "partnerAdmin.revokePortalToken": ["partnerLeads"],
  "partnerAdmin.searchPartners": ["dashboard", "customers"],
  "partnerAdmin.setCampaignEnabled": ["partnerHub"],
  "partnerAdmin.staffUsers": ["partnerLeads"],
  "partnerAdmin.templates": ["partnerHub"],
  "partnerAdmin.updateLead": ["partnerLeads"],
  "partnerAdmin.updateMessageJob": ["partnerHub"],
  "partnerAdmin.upsertCampaign": ["partnerHub"],
  "partnerAdmin.upsertContent": ["partnerHub"],
  "partnerAdmin.upsertTemplate": ["partnerHub"],
  "partnerCampaign.leaderboard": ["partnerHub"],
  "partnerPortal.issueToken": ["partnerLeads"],
  "partnerReview.complianceFlags": ["partnerLeads"],
  "partnerReview.resolveFlag": ["partnerLeads"],
  "partnerReview.submitReview": ["partnerLeads"],
  "partnerSettlement.commissionTable": ["partnerReferrals"],
  "partnerSettlement.listForMonth": ["partnerReferrals"],
  "portalMessages.listByConsultationId": LEAD,
  "portalMessages.markReadByConsultationId": LEAD,
  "portalMessages.sendByConsultationId": LEAD,
  "products.adminList": ["dashboard", "inbox", "customers", "storeSite", "products", "growth", "partnerReferrals"],
  "promoLink.counts": ["partnerHub"],
  "promoLink.create": ["partnerHub"],
  "promoLink.list": ["partnerHub"],
  "reward.approve": ["dashboard", "inbox", "customers", "partnerReferrals"],
  "reward.cancel": LEAD,
  "reward.getForLead": LEAD,
  "reward.listPending": ["partnerReferrals"],
  "reward.reject": ["dashboard", "inbox", "customers", "partnerReferrals"],
  "reward.request": LEAD,
  "rewardSettlement.cancelConfirmed": ["partnerReferrals"],
  "rewardSettlement.monthSummary": ["partnerReferrals"],
  "smsSend.preview": LEAD,
  "smsSend.send": LEAD,
  "smsSend.templates": LEAD,
  "storeAdmin.bannerDelete": ["storeSite"],
  "storeAdmin.categoryDelete": ["storeSite"],
  "storeAdmin.reviewDelete": ["storeSite"],
  "systemConfigs.listAgentSafe": LEAD,
};
```

## 부록 B — 시험 1 고정 목록(server/_core/menuProcedureMap.test.ts 에 그대로)
```ts
const SHELL = [
  "admin.me", "auth.me", "attendance.todayStatus", "attendance.setWorkStatus", "admin.mySessions", "admin.revokeSession",
  "leadInbox.notifications", "leadInbox.readNotification", "leadInbox.readAllNotifications", "admin.setOnboardingDone", "adminOps.organizationUnits",
];
const NEVER_EXPAND = [
  "admin.purgeLeadPii", "admin.purgeUser", "admin.previewPurgeUser", "admin.mergeDuplicateUsers",
  "admin.setUserRole", "admin.updateUserRole", "admin.approveUser", "admin.setAssignPause",
  "admin.setUserBranch", "admin.forceLogout", "adminOps.deleteOperationNote", "adminOps.deleteOrganizationUnit",
  "auditLogs.logViewerExport", "consultationsExport.exportCsv", "growthRules.deleteCompatibilityRule", "growthRules.deletePromotionRule",
  "hqReportExport.create", "marketingConsents.exportCsv", "partnerAdmin.deleteCareerCard", "partnerAdmin.deleteHeroSlide",
  "partnerAdmin.exportSettlementCsv", "partnerAdmin.revealBankAccount", "partnerWithdraw.withdraw", "pricingRules.exportPriceTables",
  "pricingRules.importPriceTables", "pricingRules.specialCodes.delete", "products.delete", "settlementExport.exportRange",
  "storeAdmin.bannerDelete", "storeAdmin.categoryDelete", "storeAdmin.reviewDelete", "sceneAnchors.deleteCategory",
  "roleMenuPerms.get", "roleMenuPerms.save",
];
// 코덱스 r1: 팀장 등급이지만 펼치지 않는 것 — (나) 지점 검사 없는 지점 데이터 3개 + (다) 화면 안 직급 가드 16개.
const HELD_BACK = [
  "partnerAdmin.notifications", "partnerAdmin.readNotification", "partnerAdmin.updateMessageJob",
  "opsDashboard.summary", "partnerAdmin.campaigns", "partnerAdmin.content", "partnerAdmin.setCampaignEnabled",
  "partnerAdmin.templates", "partnerAdmin.upsertCampaign", "partnerAdmin.upsertContent", "partnerAdmin.upsertTemplate",
  "partnerCampaign.leaderboard", "partnerSettlement.commissionTable", "partnerSettlement.listForMonth", "reward.approve",
  "reward.listPending", "reward.reject", "rewardSettlement.cancelConfirmed", "rewardSettlement.monthSummary",
];
const DEFAULT_CHANGE = [
  "partnerAdmin.referralCodes", "partnerAdmin.referralPerformance", "partnerAdmin.leads", "partnerAdmin.analytics",
  "partnerAdmin.advancedAnalytics", "promoLink.counts", "promoLink.create", "promoLink.list",
];
// 화면이 부르지만 지도에 일부러 넣지 않은 대표 미만 등급 경로(셸 공통·쓰는 곳 없는 코드). 검토 main 81aef79.
const REVIEWED_UNMAPPED = [
  "admin.mySessions", "admin.revokeSession", "adminOps.organizationUnits", "adminOps.runDuePublications",
  "adminOps.tags", "attendance.setWorkStatus", "attendance.todayStatus", "leadInbox.notifications",
  "leadInbox.readAllNotifications", "leadInbox.readNotification",
];
```
