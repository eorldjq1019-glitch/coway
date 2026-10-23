---
intent: PL-RP1 — 사장님 10-23 결정 "운영에 직급별 모듈 열람 권한 설정 세세하게, 이 설정은 대표가, 개발자가 막히면 안 된다" + 설계안 PRD_ROLE_MODULE_PERMS_20261023.md 의 **C안(어느 메뉴든 어느 직급에게든 켜고 끔)**. 1단계: 권한표 저장소·결정 함수·설정 화면·메뉴/주소 차단(화면 쪽). 서버 tRPC 차단·허용은 PL-RP2(이 계약 뒤)에서 한다 — **RP1 단독 배포 금지**(RP2 와 함께 나간다).
risk: high
owns:
  - customer-home/shared/roleMenuPerms.ts
  - customer-home/shared/roleMenuPerms.test.ts
  - customer-home/server/db/roleMenuPerms.ts
  - customer-home/server/db/roleMenuPerms.test.ts
  - customer-home/server/routers/roleMenuPermsRouter.ts
  - customer-home/server/routers/roleMenuPermsRouter.test.ts
  - customer-home/server/routers.ts
  - customer-home/server/routers/admin.ts
  - customer-home/server/repo/tx-ledger.json
  - customer-home/docs/design/dual-store/public-writes.json
  - customer-home/client/src/AdminApp.tsx
  - customer-home/client/src/pages/AdminAuth.tsx
  - customer-home/client/src/pages/AdminRoleGate.tsx
  - customer-home/client/src/pages/AdminRoleGate.test.tsx
  - customer-home/client/src/pages/AdminRoleMenuPerms.tsx
  - customer-home/client/src/pages/AdminRoleMenuPerms.test.tsx
  - customer-home/client/src/lib/roleMenuPermsTexts.ts
  - customer-home/client/src/components/admin/AdminNavAccordion.tsx
  - customer-home/client/src/components/admin/AdminNavAccordion.rp1.test.tsx
  - customer-home/client/src/lib/adminNavGroups.ts
  - customer-home/client/src/lib/adminHelp/screens/operations.ts
  - customer-home/server/authMe.test.ts
  - customer-home/scripts/check-rbac-parity.mjs
  - customer-home/scripts/check-rbac-parity.test.mjs
  - customer-home/scripts/check-admin-help.test.mjs
  - customer-home/client/src/locales/ko.json
  - customer-home/server/routers/misc.ts
  - customer-home/server/admin.approval.test.ts
  - customer-home/client/src/pages/AdminShell.tsx
  - customer-home/client/src/pages/AdminOpsDashboard.test.tsx
  - customer-home/client/src/lib/adminNavGroups.test.ts
  - customer-home/client/src/lib/adminHelp/screensContent.test.ts
  - _prod_batches/REPORT_PL-RP1.md
owns_source: 클로드 확인(main 1559804, 서브 조사) — 메뉴 정의 client/src/lib/adminNavGroups.ts:36-86(NavItem.minRole :16, NavGroup.minRole :26, MinRole 에 branch_manager 없음) / 메뉴 필터 client/src/components/admin/AdminNavAccordion.tsx(151줄) :36-37 normalizeRole·userRank, :54 그룹 필터, :56 항목 필터, :57 기능 플래그 필터 / 주소 차단 client/src/pages/AdminAuth.tsx(199줄) RoleGate :70-169(:132 userRank, :133 requiredRank, :140-146 MFA, :148 통과), AdminProtected :171-198 / 라우트 client/src/AdminApp.tsx(148줄) :59-94 — 메뉴 18개 경로와 숨은 경로 /partner-content·/partner-campaigns·/partner-messages·/partner-analytics(manager), /partner-frontend·/partner-settings(president), /store-site/home-editor(president) / admin.me server/routers/admin.ts:60-64(firebaseAuthedProcedure, role·branchId 반환, 195줄) / 역할 shared/roles.ts:1-43(ROLE_RANK, normalizeRole: developer→super_admin) / 캐시 선례 server/db/slaConfig.ts:20-33(60초 TTL, 1.5초 타임아웃, 실패 시 기본값, __resetSlaCache) / 저장 문서 선례 `systemConfigs` 컬렉션(문서 id 가 키, db/autoAssign.ts:51) / 도움말 원장 scripts/check-admin-help.mjs(새 nav 경로는 화면 도움말 키 필요, :81-83) / 쓰기 원장 server/repo/tx-ledger.json·docs/design/dual-store/public-writes.json(scripts scan-public-writes.mjs --write 로 갱신).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-RP1 — 직급별 메뉴 권한 1단계(저장·설정 화면·화면 차단)

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 한글은 파일 편집 도구로(셸 금지), 커밋 전 diff 에 `??` 없는지 확인.
2. **실패하는 시험 먼저.** 200줄 규칙(새 파일 포함). 커밋 항목별 `feat(coway): PL-RP1-<번호> …` + REPORT(verify 원문 끝 40줄).
3. 하네스는 포그라운드로 끝까지.

## 용어
- 메뉴 id 18개(고정): `dashboard`(ADMIN_BASE), `inbox`, `customers`, `insights`, `storeSite`, `products`, `growth`, `partnerLeads`, `partnerReferrals`, `partnerHub`, `overview`, `branches`, `approvals`, `system`, `pricingRules`, `legal`, `marketingConsents`, `auditLogs`.
- 표에 오르는 직급 3개: `agent`·`manager`·`branch_manager`. **president·super_admin 은 항상 전부 허용**(표에 없음, 저장값이 무엇이든). pending·rejected·revoked·resigned 등은 항상 거부.
- 기본값 = 지금 adminNavGroups.ts 의 minRole 그대로(예 inbox: agent·manager·branch_manager 켜짐 / insights: manager·branch_manager 켜짐, agent 꺼짐 / auditLogs: 셋 다 꺼짐).

## 할 일
1. **shared/roleMenuPerms.ts**(순수 함수, 시험 먼저 roleMenuPerms.test.ts): `MENU_IDS`, `MENU_DEFAULT_MIN_ROLE`(id→agent|manager|president), `defaultGrants()`, `normalizeGrants(raw: unknown)`(**문서가 있을 때 쓰는 정규화: 누락·불리언 아닌 칸은 false**, 알 수 없는 메뉴 id·직급 키는 버림 — 예외 던지지 않음. 기본값으로 채우는 건 문서 부재일 때만 — fail-closed), `canAccessMenu(role, menuId, grants)`. 시험: 기본값이 지금 minRole 과 18개 모두 일치 / president·super_admin·"developer" 는 grants 가 전부 false 여도 true / pending·rejected·revoked 는 grants 가 true 여도 false / 깨진 입력(null·문자열·배열) → 18×3 전부 false / `{inbox:{agent:"yes"}}` → inbox.agent 를 포함해 18×3 전부 false(누락 칸이 기본값으로 되살아나면 안 된다) / `{inbox:{agent:true}}` → inbox.agent 만 true / 알 수 없는 menuId → false.
2. **server/db/roleMenuPerms.ts**: 문서 `systemConfigs/roleMenuPermissions` `{ grants, updatedAt, updatedBy, version }`. `getRoleMenuGrants()` — slaConfig.ts 와 같은 60초 TTL·1.5초 타임아웃이되 **fail-closed**: 문서가 없을 때만 `defaultGrants()`, 조회 예외·타임아웃이면 `{ grants: 현장 3직급 전부 false, degraded: true }`(대표·개발자는 canAccessMenu 에서 항상 통과하므로 잠기지 않는다; degraded 결과는 캐시하지 마라). `__resetRoleMenuCache()`. 버전 규칙: 문서 부재 → `version: 0`(기본값 grants), 저장은 `expectedVersion` 이 현재 version(부재면 0)과 같을 때만, 저장 후 version+1(최초 저장 후 1). 조회 반환은 `{ grants, version, degraded }` — degraded 면 `version: null`. `saveRoleMenuGrants({ grants, expectedVersion, actorId, actorEmail })` — **firestore.runTransaction 안에서** 버전 확인(다르면 CONFLICT) + 문서 쓰기 + 같은 트랜잭션의 감사 로그(action `roleMenuPerms.update`, before/after 의 바뀐 칸 목록) — 기존 트랜잭션 감사 헬퍼(txAuditLog 등)를 grep 으로 찾아 쓴다. 저장 후 이 인스턴스 캐시 초기화. 시험: 문서 부재 → version 0 / expectedVersion 0 으로 최초 저장 → version 1 / 저장→조회 반영 / 버전 불일치 → 쓰기 0·감사 0 / 감사 쓰기 실패(목) → 문서 미변경 / 문서 없음 → 기본값 / Firestore 조회 예외·타임아웃 → 현장 3직급 전부 false + degraded, 다음 호출에서 다시 조회(캐시 안 됨).
3. **라우터** server/routers/roleMenuPermsRouter.ts — `get`(presidentProcedure: 현재 grants·version·degraded; get 은 캐시를 쓰지 말고 매번 읽는다), save 는 서버에서도 현재 조회가 degraded 면 SERVICE_UNAVAILABLE·쓰기 0, `save`(presidentProcedure, 입력 zod: grants 는 18개 id × 3 직급 불리언 전부 필수, expectedVersion 정수). presidentProcedure 는 super_admin 도 통과(trpc.ts:144) — 대표·개발자만 편집. routers.ts 에 `roleMenuPerms` 로 등록. 시험(roleMenuPermsRouter.test.ts): agent·manager·branch_manager 호출 → FORBIDDEN 이고 문서·감사 쓰기 0회 / president·super_admin save 성공 / 입력에 메뉴 하나 빠짐 → BAD_REQUEST·쓰기 0.
4. **admin.me 와 auth.me 둘 다**(RoleGate 는 auth.me — AdminAuth.tsx:79, 메뉴는 AdminShell 의 admin.me) 에 `menuGrants: Record<menuId, boolean>`(현재 사용자 직급 기준 `canAccessMenu` 결과 18개) 추가. 계산은 server/db/roleMenuPerms.ts 의 `menuGrantsForRole(role)` 한 곳. 기존 반환 필드 유지. server/admin.approval.test.ts:111(admin.me)·server/authMe.test.ts:98(auth.me) 의 `toEqual` 단언은 기존 필드 + menuGrants 18개를 함께 단언하도록 고친다(지우지 마라).
5. **주소 차단**: AdminAuth.tsx 의 RoleGate 를 새 파일 client/src/pages/AdminRoleGate.tsx 로 옮기고(AdminAuth.tsx 는 import·재export 만 — 줄 수를 늘리지 마라), `AdminProtected` 에 선택 prop `menuId` 추가. 판정: `menuId` 가 있으면 **`me.menuGrants[menuId] === true` 이고(MFA 절차는 지금과 같이 먼저)**, 함께 `minRole` 이 있으면 rank 조건도 만족해야 통과. `me.menuGrants` 가 없으면(구버전 서버) **그 menuId 의 기본 minRole(`MENU_DEFAULT_MIN_ROLE`)로 rank 판정**(예 /audit-logs 는 president — minRole prop 을 지웠어도 agent 가 통과하면 안 된다). AdminApp.tsx: 메뉴 18개 경로는 `menuId` 만(minRole 제거), 숨은 경로는 `menuId` + 지금 minRole 유지 — /partner-content·/partner-campaigns·/partner-messages·/partner-analytics·/partner-frontend·/partner-settings → `partnerHub`, /store-site/home-editor → `storeSite`. /developer/:section·/callcenter 는 그대로(super_admin). 시험(AdminRoleGate.test.tsx): menuGrants 에서 꺼진 메뉴 → 권한 부족 카드 / 켜진 메뉴(기본 minRole 보다 낮은 직급) → 통과 / 숨은 경로는 메뉴 켜져도 minRole 미달이면 거부 / menuGrants 없음 → 그 메뉴 기본 minRole 로 rank 판정(agent 가 /audit-logs → 거부) / MFA 미검증이면 메뉴가 켜져 있어도 MFA 화면.
6. **메뉴 숨김**: AdminShell.tsx:93 이 이미 읽는 `meQuery.data?.menuGrants` 를 AdminNavAccordion 에 prop 으로 넘긴다(Accordion 안에서 새로 useQuery 하지 마라 — adminPolling.test.ts:104 금지 단언). AdminNavAccordion.tsx 항목 필터를 `menuGrants` 기준으로(항목에 `menuId` 를 adminNavGroups.ts 에서 붙인다). **`menuId` 가 없는 항목(예 '직급별 메뉴 권한', 개발자 메뉴)은 지금처럼 그 항목의 minRole 로 판정.** 그룹은 보이는 항목이 1개 이상이면 노출(그룹 minRole 필터 대신). menuGrants 없으면 지금 rank 필터. 기능 플래그·검색 필터 유지. 개발자 그룹(super_admin)은 그대로. 시험(AdminNavAccordion.rp1.test.tsx): agent 에게 auditLogs 켜짐 → '운영 설정' 그룹에 감사 로그만 보임 / manager 에게 products 꺼짐 → 제품 관리 안 보임 / super_admin → 전부 / president → '직급별 메뉴 권한' 보임, agent·manager·branch_manager → 그 항목 안 보임(menuGrants 가 전부 true 여도).
7. **설정 화면** client/src/pages/AdminRoleMenuPerms.tsx(≤200줄). 문구는 전부 i18n 키 `roleMenuPerms.*` 로 `t("roleMenuPerms.x", { defaultValue: "…" })` 호출 + client/src/locales/ko.json 에 같은 키·한국어 값 추가(메뉴 이름·직급 이름은 roleMenuPermsTexts.ts 에 키 목록만 두고 표시도 t()). 시험에 "화면이 쓰는 roleMenuPerms.* 키가 ko.json 에 모두 있다" 단언. degraded 응답(version null)이면 상단에 "권한표를 불러오지 못했습니다 — 저장할 수 없습니다" 안내, 스위치·저장 버튼 비활성(저장 호출 0회 시험). 표(행 = 메뉴 18개, 묶음 제목 포함 / 열 = 상담원·팀장·지점장) 칸마다 스위치, 상단 안내 "대표·개발자는 항상 모든 메뉴를 봅니다", '기본값으로 되돌리기'(화면 상태만, 저장은 따로), 저장 버튼(저장 중 비활성, 버전 충돌 시 "다른 관리자가 먼저 바꿨습니다 — 새로고침" 안내). 경로 `/role-permissions`, adminNavGroups.ts '운영 설정 → 조직·권한' 에 "직급별 메뉴 권한"(minRole president, menuId 없음 — 이 화면 자체는 표 대상이 아님) 추가, AdminApp.tsx 에 `<AdminProtected minRole="president">`. 도움말 operations.ts 에 '/role-permissions' 화면 항목(sourceFiles·sourceHash 는 `MSYS_NO_PATHCONV=1 node scripts/admin-help-hash.mjs /role-permissions` 로). save 는 `{ version: 새 버전 }` 을 돌려주고, 화면은 성공 시 그 값으로 expectedVersion 상태를 바꾸고 `roleMenuPerms.get` 을 invalidate. 시험(AdminRoleMenuPerms.test.tsx): 18행 렌더 / 스위치 변경 후 저장 → save 에 18×3 전부 전달 / 저장 중 버튼 disabled / **연속 2회 저장 → 두 번째 호출의 expectedVersion 이 첫 저장 결과 version**.
7-1. 깨지는 기존 시험·게이트 정정(단언 삭제 금지, 새 사실로 갱신): AdminOpsDashboard.test.tsx:243 정규식과 :260 의 `/insights` 라우트 원문 검사(시험 제목 포함) → `menuId="insights"` / scripts/check-rbac-parity.mjs:87 파서가 `minRole` 뿐 아니라 `menuId` 라우트도 수집하게 하고(menuId 라우트의 기준 역할 = `MENU_DEFAULT_MIN_ROLE[menuId]`, 숨은 경로는 minRole 과 menuId 둘 다), `/role-permissions` → `roleMenuPerms` 라우터를 ROUTE_PROCEDURE_MAP 에 추가, check-rbac-parity.test.mjs 에 menuId 라우트 수집 시험 추가 / scripts/check-admin-help.test.mjs:175 경로 수 24 → 25 와 `/role-permissions` / adminNavGroups.test.ts:15 운영 설정 최대 항목 수·:127 section 배열에 새 '직급별 메뉴 권한' 반영 / adminHelp/screensContent.test.ts:10 도움말 화면 수 24 → 25 와 '/role-permissions' 포함.
8. 쓰기 원장: `node scripts/scan-public-writes.mjs --write` 후 public-writes.json 의 provisional 개수가 직전과 같은지 REPORT 에 적고, tx-ledger.json 에 새 트랜잭션 등록(기존 형식).

## 하지 마라 / 해도 된다
- 하지 마라: server/_core/trpc.ts·다른 라우터의 권한 빌더 변경(RP2 범위), 메뉴 화면 내부 버튼 가드 변경, 개발자 메뉴 표에 넣기, 대표·개발자를 끌 수 있게 만들기, `typeof runTransaction` 같은 대체 경로.
- 해도 된다: 새 파일, 기존 RoleGate 시험이 있으면 import 경로만 고치기(단언 유지).
