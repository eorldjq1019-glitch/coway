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
1. **shared/roleMenuPerms.ts**(순수 함수, 시험 먼저 roleMenuPerms.test.ts): `MENU_IDS`, `MENU_DEFAULT_MIN_ROLE`(id→agent|manager|president), `defaultGrants()`, `normalizeGrants(raw: unknown)`(알 수 없는 메뉴 id·직급 키·불리언 아닌 값은 버리고 기본값으로 채움 — 예외 던지지 않음), `canAccessMenu(role, menuId, grants)`. 시험: 기본값이 지금 minRole 과 18개 모두 일치 / president·super_admin·"developer" 는 grants 가 전부 false 여도 true / pending·rejected·revoked 는 grants 가 true 여도 false / 깨진 입력(null·문자열·배열·`{inbox:{agent:"yes"}}`) → 기본값 / 알 수 없는 menuId → false.
2. **server/db/roleMenuPerms.ts**: 문서 `systemConfigs/roleMenuPermissions` `{ grants, updatedAt, updatedBy, version }`. `getRoleMenuGrants()` — slaConfig.ts 와 같은 60초 TTL·1.5초 타임아웃·실패 시 `defaultGrants()`, `__resetRoleMenuCache()`. `saveRoleMenuGrants({ grants, expectedVersion, actorId, actorEmail })` — **firestore.runTransaction 안에서** 버전 확인(다르면 CONFLICT) + 문서 쓰기 + 같은 트랜잭션의 감사 로그(action `roleMenuPerms.update`, before/after 의 바뀐 칸 목록) — 기존 트랜잭션 감사 헬퍼(txAuditLog 등)를 grep 으로 찾아 쓴다. 저장 후 이 인스턴스 캐시 초기화. 시험: 저장→조회 반영 / 버전 불일치 → 쓰기 0·감사 0 / 감사 쓰기 실패(목) → 문서 미변경 / Firestore 조회 실패 → 기본값.
3. **라우터** server/routers/roleMenuPermsRouter.ts — `get`(presidentProcedure: 현재 grants·version), `save`(presidentProcedure, 입력 zod: grants 는 18개 id × 3 직급 불리언 전부 필수, expectedVersion 정수). presidentProcedure 는 super_admin 도 통과(trpc.ts:144) — 대표·개발자만 편집. routers.ts 에 `roleMenuPerms` 로 등록. 시험(roleMenuPermsRouter.test.ts): agent·manager·branch_manager 호출 → FORBIDDEN 이고 문서·감사 쓰기 0회 / president·super_admin save 성공 / 입력에 메뉴 하나 빠짐 → BAD_REQUEST·쓰기 0.
4. **admin.me** 에 `menuGrants: Record<menuId, boolean>`(현재 사용자 직급 기준 `canAccessMenu` 결과 18개) 추가. 기존 반환 필드 유지. admin.ts 가 200줄을 넘으면 계산을 server/db/roleMenuPerms.ts 의 `menuGrantsForRole(role)` 로 빼서 한 줄로 부른다.
5. **주소 차단**: AdminAuth.tsx 의 RoleGate 를 새 파일 client/src/pages/AdminRoleGate.tsx 로 옮기고(AdminAuth.tsx 는 import·재export 만 — 줄 수를 늘리지 마라), `AdminProtected` 에 선택 prop `menuId` 추가. 판정: `menuId` 가 있으면 **`me.menuGrants[menuId] === true` 이고(MFA 절차는 지금과 같이 먼저)**, 함께 `minRole` 이 있으면 rank 조건도 만족해야 통과. `me.menuGrants` 가 없으면(구버전 서버) 지금 rank 판정으로 대체. AdminApp.tsx: 메뉴 18개 경로는 `menuId` 만(minRole 제거), 숨은 경로는 `menuId` + 지금 minRole 유지 — /partner-content·/partner-campaigns·/partner-messages·/partner-analytics·/partner-frontend·/partner-settings → `partnerHub`, /store-site/home-editor → `storeSite`. /developer/:section·/callcenter 는 그대로(super_admin). 시험(AdminRoleGate.test.tsx): menuGrants 에서 꺼진 메뉴 → 권한 부족 카드 / 켜진 메뉴(기본 minRole 보다 낮은 직급) → 통과 / 숨은 경로는 메뉴 켜져도 minRole 미달이면 거부 / menuGrants 없음 → rank 판정 / MFA 미검증이면 메뉴가 켜져 있어도 MFA 화면.
6. **메뉴 숨김**: AdminNavAccordion.tsx 항목 필터를 `menuGrants` 기준으로(항목에 `menuId` 를 adminNavGroups.ts 에서 붙인다). 그룹은 보이는 항목이 1개 이상이면 노출(그룹 minRole 필터 대신). menuGrants 없으면 지금 rank 필터. 기능 플래그·검색 필터 유지. 개발자 그룹(super_admin)은 그대로. 시험(AdminNavAccordion.rp1.test.tsx): agent 에게 auditLogs 켜짐 → '운영 설정' 그룹에 감사 로그만 보임 / manager 에게 products 꺼짐 → 제품 관리 안 보임 / super_admin → 전부.
7. **설정 화면** client/src/pages/AdminRoleMenuPerms.tsx(≤200줄, 문구는 client/src/lib/roleMenuPermsTexts.ts): 표(행 = 메뉴 18개, 묶음 제목 포함 / 열 = 상담원·팀장·지점장) 칸마다 스위치, 상단 안내 "대표·개발자는 항상 모든 메뉴를 봅니다", '기본값으로 되돌리기'(화면 상태만, 저장은 따로), 저장 버튼(저장 중 비활성, 버전 충돌 시 "다른 관리자가 먼저 바꿨습니다 — 새로고침" 안내). 경로 `/role-permissions`, adminNavGroups.ts '운영 설정 → 조직·권한' 에 "직급별 메뉴 권한"(minRole president, menuId 없음 — 이 화면 자체는 표 대상이 아님) 추가, AdminApp.tsx 에 `<AdminProtected minRole="president">`. 도움말 operations.ts 에 '/role-permissions' 화면 항목(sourceFiles·sourceHash 는 `MSYS_NO_PATHCONV=1 node scripts/admin-help-hash.mjs /role-permissions` 로). 시험(AdminRoleMenuPerms.test.tsx): 18행 렌더 / 스위치 변경 후 저장 → save 에 18×3 전부 전달 / 저장 중 버튼 disabled.
8. 쓰기 원장: `node scripts/scan-public-writes.mjs --write` 후 public-writes.json 의 provisional 개수가 직전과 같은지 REPORT 에 적고, tx-ledger.json 에 새 트랜잭션 등록(기존 형식).

## 하지 마라 / 해도 된다
- 하지 마라: server/_core/trpc.ts·다른 라우터의 권한 빌더 변경(RP2 범위), 메뉴 화면 내부 버튼 가드 변경, 개발자 메뉴 표에 넣기, 대표·개발자를 끌 수 있게 만들기, `typeof runTransaction` 같은 대체 경로.
- 해도 된다: 새 파일, 기존 RoleGate 시험이 있으면 import 경로만 고치기(단언 유지).
