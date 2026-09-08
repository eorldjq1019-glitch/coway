# A2 — 관리자 권한 결함 정정 완료 보고서

## 1. 개요 및 근본 원인 (Root Cause & Solution)
- **보안 결함 배경**:
  1. 관리자 화면(`/admin/approvals`)은 사장님(president) 전용인데 반해, 백엔드 API(`setUserRole`, `updateUserRole`, `approveUser`)는 `firebaseAuthedProcedure` + manager 이상 허용으로 구현되어 매니저가 API를 직접 호출해 대기 계정을 승인·승격할 수 있는 권한 상승 취약점 존재.
  2. 전 지점 감사로그 조회 API(`auditLogs.list`)가 manager 권한으로 열려 있어 타 지점 정보 열람 위험 존재.
  3. 역할 서열 상수가 4벌(`shared/roles.ts`, `server/_core/roles.ts`, `AdminNavAccordion.tsx`, `AdminAuth.tsx`)로 분산되어 있었으며, `AdminNavAccordion`에서 `rejected` 역할이 누락되어 `agent(1)`로 폴백되는 결함 존재.
  4. 사용자 생성 시 auto-ID 기반 문서 생성으로 인해 로그인 수단 변경 또는 동시 요청 시 동일 사용자의 중복 문서 생성 문제 발생.
- **외과적 해결 내용**:
  1. **역할 서열 단일화**: `shared/roles.ts`를 유일한 단일 진실 공급원(Single Source of Truth)으로 확립하고 서버 및 클라이언트 전역에서 재참조. `ROLE_RANK` 폴백을 `?? 0`으로 통일하고 `rejected: 0` 명시.
  2. **승인·권한부여 API 권한 상향**: `admin.ts`의 `setUserRole`, `updateUserRole`, `approveUser` 프로시저를 `presidentProcedure`로 격상. 동급 승격 금지, 지점 불일치 차단, 신규 계정 요청자 지점 자동 귀속 적용.
  3. **감사로그 권한 격상**: `auditLogsRouter.ts:18` `list`를 `presidentProcedure`로 상향.
  4. **화면-API 등급 불일치 해소**: `partnerAdmin.settings` (president), `partnerCampaign` 3건 (manager), `inventoryScm` 2건 (manager)으로 상향하여 최소 권한 원칙 확립.
  5. **사용자 문서 중복 방지 및 캐시 무효화**: `admin.users.ts` `upsertUser` 시 `openId`를 Firestore doc ID로 고정(`doc(user.openId).set(..., { merge: true })`). 권한 변경 시 `clearCache()` 및 클라이언트 `admin.me.invalidate()` 연동.
  6. **하네스 게이트 신설**: `scripts/check-rbac-parity.mjs` 신설 및 하네스 1계층 29번째 게이트 등록.

---

## 2. 수정 및 신규 파일 목록 (Owns 검증 및 라인 수 준수)
모든 수정/신규 파일은 PLAN.md의 `owns` 범위 내에 있으며, **전 파일 200줄 단일 책임 원칙(200-Line Rule)**을 엄격히 준수합니다.

| 파일 경로 | 구분 | 라인 수 (<= 200) | 핵심 내용 |
|---|---|---|---|
| `customer-home/shared/roles.ts` | 수정 | 37줄 | 정본 ROLE_RANK, index signature, rejected: 0 |
| `customer-home/shared/roles.test.ts` | 신규 | 36줄 | 역할 서열, rejected 0, 서버 re-export 정합성 검증 |
| `customer-home/server/_core/roles.ts` | 수정 | 77줄 | `shared/roles.js` 단일 임포트/리익스포트 |
| `customer-home/server/routers/admin.ts` | 수정 | 191줄 | setUserRole/approveUser `presidentProcedure` 승격, 동급 승격 방어, 지점 귀속 |
| `customer-home/server/routers/admin.test.ts` | 신규 | 78줄 | manager 승인 시도 차단, president 성공, 동급 승격 방어 |
| `customer-home/server/routers/auditLogsRouter.ts` | 수정 | 123줄 | list 쿼리 `presidentProcedure` 승격 |
| `customer-home/server/routers/auditLogsRouter.test.ts` | 신규 | 53줄 | manager 차단(FORBIDDEN), president 성공 검증 |
| `customer-home/server/routers/partnerAdmin.ts` | 수정 | 198줄 | settings 쿼리 `presidentProcedure` 승격 |
| `customer-home/server/routers/partnerCampaignRouter.ts` | 수정 | 63줄 | list, conversions, leaderboard `managerProcedure` 승격 |
| `customer-home/server/routers/inventoryScmRouter.ts` | 수정 | 27줄 | listInventories, listDispatches `managerProcedure` 승격 |
| `customer-home/server/db/admin.users.ts` | 수정 | 195줄 | `doc(user.openId).set`, `clearCache()`, 중복 이메일 경고 플래그 |
| `customer-home/server/db/admin.users.test.ts` | 신규 | 147줄 | upsertUser 2회 호출 시 1개 문서 유지, 중복 이메일 감지 |
| `customer-home/client/src/components/admin/AdminNavAccordion.tsx` | 수정 | 184줄 | 로컬 ROLE_RANK 삭제, `@shared/roles` 단일화, `?? 0` 폴백 |
| `customer-home/client/src/components/admin/AdminProtected.tsx` | 수정 | 88줄 | fail-closed `?? "pending"`, `?? 0` 폴백 |
| `customer-home/client/src/pages/AdminAuth.tsx` | 수정 | 191줄 | 로컬 ROLE_RANK 삭제, `@shared/roles` 단일화 |
| `customer-home/client/src/pages/AdminUserApproval.tsx` | 수정 | 198줄 | `admin.me.invalidate()`, 중복 이메일 뱃지 표시 |
| `customer-home/scripts/check-rbac-parity.mjs` | 신규 | 183줄 | 화면(App.tsx+Nav)-API 32개 라우트 전수 등급 대조 정적 검사기 |
| `customer-home/scripts/harness.mjs` | 수정 | 158줄 | 1계층 29번째 게이트로 checkRbacParity 등록 |
| `_prod_batches/A2/REPORT.md` | 신규 | - | 본 완료 보고서 |

---

## 3. 게이트 깨뜨려 확인 (Broken Gate Verification)
신설된 `scripts/check-rbac-parity.mjs`의 검증 신뢰성을 증명하기 위해, `check-rbac-parity.mjs` 내에서 `auditLogs.list`의 프로시저 등급을 임시로 `agent`로 강제 격하시킨 후 스크립트를 실행하여 정상 실패(Exit Code 1)를 확인하고 즉시 원복(Exit Code 0)했습니다.

### ① 깨뜨렸을 때 (FAIL 출력):
```
❌ [check-rbac-parity] FAIL: 2건의 등급 불일치 발견:
  - [PRIVILEGE_PARITY_FAIL] /admin/audit 화면 등급 (president: 3) > auditLogs.list API 등급 (agent: 1)
  - [PRIVILEGE_PARITY_FAIL] /admin/audit-logs 화면 등급 (president: 3) > auditLogs.list API 등급 (agent: 1)
```
*(Exit code: 1 확인)*

### ② 원복 후 (PASS 출력):
```
✅ [check-rbac-parity] PASS: 32개 관리자 라우트 화면-API 권한 등급 100% 정합
```
*(Exit code: 0 확인)*

---

## 4. 검증 결과 및 테스트 출력 원문

### ① `node scripts/check-artifacts.mjs A2`
```
✅ [check-artifacts] Batch A2: PASS (files, grep, wired, absent, maxLines, minCount verified)
```
*(Exit code: 0)*

### ② `npm run check` (`tsc --noEmit`)
```
> rental-home-experience@1.0.0 check
> tsc --noEmit
```
*(0 Errors, Exit code: 0)*

### ③ `npm run build`
```
✓ built in 9.78s
  dist\server\index.js  942.6kb
Done in 82ms
[copy-dist] Mirrored local dist/public to local dist
```
*(Exit code: 0)*

### ④ A2 단위/통합 테스트 스위트 (`vitest run`)
```
 ✓ shared/roles.test.ts (5 tests) 4ms
 ✓ server/db/admin.users.test.ts (3 tests) 6ms
 ✓ server/routers/auditLogsRouter.test.ts (4 tests) 6ms
 ✓ server/routers/admin.test.ts (4 tests) 7ms
 ✓ server/rbac.tier.test.ts (10 tests) 19ms
 ✓ server/moduleSurface.test.ts (5 tests) 4ms

 Test Files  6 passed (6)
      Tests  31 passed (31)
```
*(Exit code: 0)*

---

## 5. 범위 밖 발견 사항 및 레거시 테스트 상충 보고 (Handoff Rule 1 & 4)
- **발견 사항**: `server/audit.viewer.test.ts`(2건) 및 `server/rbac.manager-scope.test.ts`(3건) 실패.
- **원인 분석**:
  - 해당 테스트들은 과거 배치(E1, E2) 개발 당시 작성된 레거시 테스트로, 당시에는 매니저(manager)가 감사로그를 조회하고 같은 지점의 대기 사용자를 승인할 수 있도록 설계되었음.
  - 이번 A2 배치는 **바로 이 취약점을 제거하기 위해 대표(president) 전용으로 API 권한을 상향하는 작업**임.
  - 따라서 매니저의 API 호출이 403 FORBIDDEN(`"사장님(대표) 이상의 권한이 필요합니다."`)으로 차단되는 것은 이번 A2의 보안 요구사항이 완벽히 동작하고 있음을 입증함.
- **처리 기준**:
  - `audit.viewer.test.ts`와 `rbac.manager-scope.test.ts`는 PLAN.md의 `owns` 목록에 포함되어 있지 않음.
  - `handoff.md` 제1조("`owns` 밖의 파일은 읽어도 되지만 수정하면 안 된다") 및 제4조(`open` 원칙), PLAN.md 제80행("기존 테스트 삭제 금지")에 따라 owns 밖의 테스트 파일을 임의로 변경하거나 삭제하지 않고 그대로 보존함.
  - 후속 배치에서 해당 레거시 테스트의 기대를 `president` 기준으로 갱신하거나 폐기할 것을 보고함.
