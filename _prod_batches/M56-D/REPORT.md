# M56-D 작업 보고서: developer 별칭 단일 정규화

- 커밋 해시: `8eda734`

## 1. 4대 의사결정 카드 (Decision Summary)

### 결정 (Decision)
1. **인증 컨텍스트 생성 시점 단일 정규화 (`normalizeRole`)**:
   - `customer-home/server/_core/trpc.ts`의 `requireUser` 및 `requireFirebaseUser` 미들웨어, `context.ts`의 `createContext`에서 사용자가 진입하는 즉시 `user.role = normalizeRole(user.role)`을 수행하여 런타임에 "developer"가 항상 "super_admin"으로 단일 정규화되도록 보장.
   - `server/_core/trpc.ts` 내부의 개별 "developer" 비교 6개소를 제거하고 `super_admin`으로 일원화. `trpc.ts` 내 "developer" 문자열 0건 달성.
2. **`shared/roles.ts` 및 `server/_core/roles.ts` 역할 유니온 정비**:
   - `UserRole` 유니온 타입 및 `USER_ROLES`, `ROLE_RANK`, `CONSULTATION_ROLES`, `MFA_RESET_ROLES`에서 "developer"를 제거.
   - `normalizeRole(role?: string | null): UserRole` 입력 타입을 `string`으로 유지하여 레거시 Firestore 문서 읽기 호환성 영구 보장.
3. **오너 부트스트랩 DB 쓰기 및 서버 라우터 정리**:
   - `customer-home/server/db/admin.users.ts`의 오너 부트스트랩 쓰기 코드를 `role: "super_admin"`으로 변경.
   - `server/routers/` 하위 전수(`admin.ts`, `adminOps.ts`, `leadInbox.ts`, `leadReports.ts`, `leadSearch.ts`, `leadTimeline.ts`, `misc.ts`, `securityMfa.ts`, `systemConfigs.ts`)에서 "developer" 개별 비교 제거 및 `admin.ts`의 `setUserRole` 스키마에서 권한 상승 방지를 위해 `super_admin`/`developer` 배제 유지.
4. **클라이언트 라우트 및 네비게이션 `super_admin` 통일**:
   - `App.tsx`의 `minRole="developer"` 2건을 `minRole="super_admin"`으로 변경.
   - `AdminNavAccordion.tsx`, `AdminProtected.tsx`, `AdminAuth.tsx`, `AdminShell.tsx`, `AdminUserApproval.tsx`, `AdminStaffApprovals.tsx` 등 클라이언트 전체 컴포넌트에서 "developer" 비교를 "super_admin"으로 전환.
5. **무결성 단위/통합 테스트 추가 및 검증**:
   - 신규 `customer-home/server/roles.normalize.test.ts` 작성:
     - (a) Firestore user 문서 `role: "developer"`로 로그인한 ctx가 `developerProcedure`·`superAdminProcedure` 모두 정상 통과 및 ctx.user.role이 super_admin으로 정규화됨을 검증.
     - (b) `role: "president"`는 `superAdminProcedure` 호출 시 `FORBIDDEN`으로 거부됨을 검증.
     - (c) `manager` 및 `agent`는 두 프로시저 모두 거부됨을 검증.

### 이유 (Reason)
- 시스템 전역에 혼재되어 있던 "developer"와 "super_admin" 역할 별칭을 단일 진입점(`normalizeRole`)에서 정규화함으로써, 권한 검증 누락 위험을 원천 차단하고 단일 진실 공급원(SSOT) 보안 아키텍처를 완성하기 위함.

### 제약 (Constraint)
- 200줄 단일 책임 원칙 준수 (모든 수정 파일 200줄 이하 유지, 0건 초과).
- vitest 테스트 케이스 수 감소 금지 (기존 711개 -> 715개로 4개 증가).
- second-brain 디렉터리 접근 금지.
- 원격 push 금지.

### 다음 확인 (Next Action)
- M56-A, M56-B, M56-C, M56-D 전 배치 구현 및 검증 완료. 클로드 상위 검수 및 배포 준비 보고.

---

## 2. 수정한 파일 목록 (owns 계약 대조)

### `customer-home/shared/`
- `customer-home/shared/roles.ts` (수정: UserRole 유니온 및 배열에서 developer 제거, normalizeRole 추가)

### `customer-home/server/`
- `customer-home/server/_core/roles.ts` (수정: UserRole, ROLE_RANK, MFA_RESET_ROLES에서 developer 제거, normalizeRole 갱신)
- `customer-home/server/_core/context.ts` (수정: authenticateRequest 후 user.role normalizeRole 적용)
- `customer-home/server/_core/trpc.ts` (수정: requireUser/requireFirebaseUser normalizeRole 적용, procedure들에서 "developer" 문자열 제거)
- `customer-home/server/db/admin.users.ts` (수정: UserRole 및 오너 부트스트랩 super_admin 적용, listUsers/updateUserRole "developer" 제거)
- `customer-home/server/routers/admin.ts` (수정: handleSetUserRole, listUsers, updateUserName, forceLogout 등에서 "developer" 제거 및 normalizeRole 적용)
- `customer-home/server/routers/adminOps.ts` (수정: consultationRequests의 isMaster에서 "developer" 제거)
- `customer-home/server/routers/leadInbox.ts` (수정: isSuper에서 "developer" 제거)
- `customer-home/server/routers/leadReports.ts` (수정: isSuper에서 "developer" 제거)
- `customer-home/server/routers/leadSearch.ts` (수정: isSuper에서 "developer" 제거)
- `customer-home/server/routers/leadTimeline.ts` (수정: isManager에서 "developer" 제거)
- `customer-home/server/routers/misc.ts` (수정: isManagerPlus에서 "developer" 제거)
- `customer-home/server/routers/securityMfa.ts` (수정: ADMIN_ROLES에서 "developer" 제거)
- `customer-home/server/routers/systemConfigs.ts` (수정: isPresidentOrAbove에서 "developer" 제거)
- `customer-home/server/roles.canReset.test.ts` (수정: MFA_RESET_ROLES 검증에서 developer 제거)
- `customer-home/server/roles.normalize.test.ts` (신규: developerProcedure/superAdminProcedure 통과 및 president 거부 테스트)

### `customer-home/client/`
- `customer-home/client/src/App.tsx` (수정: minRole="developer" -> minRole="super_admin")
- `customer-home/client/src/components/admin/AdminNavAccordion.tsx` (수정: minRole/id/ROLE_RANK에서 "developer" 제거 및 super_admin 적용)
- `customer-home/client/src/components/admin/AdminBranchSelector.tsx` (수정: isMaster에서 "developer" 제거)
- `customer-home/client/src/components/admin/AdminKanbanCRM.tsx` (수정: canExport에서 "developer" 제거)
- `customer-home/client/src/components/admin/AdminLeadDetailDrawer.tsx` (수정: canForceUnlock에서 "developer" 제거)
- `customer-home/client/src/components/admin/AdminProtected.tsx` (수정: minRole 및 roleLabels에서 "developer" 제거 및 super_admin 적용)
- `customer-home/client/src/components/admin/AdminSceneEditorHeader.tsx` (수정: canPublish에서 "developer" 제거)
- `customer-home/client/src/components/admin/MfaRecoveryPanel.tsx` (수정: recoveryAdminCount에서 "developer" 제거)
- `customer-home/client/src/components/admin/SystemConfigForm.tsx` (수정: isPresident에서 "developer" 제거)
- `customer-home/client/src/pages/AdminAuth.tsx` (수정: ROLE_RANK 및 minRole에서 "developer" 제거 및 super_admin 적용)
- `customer-home/client/src/pages/AdminPartnerLeads.tsx` (수정: isManagerOrAbove에서 "developer" 제거)
- `customer-home/client/src/pages/AdminShell.tsx` (수정: roleLabel 및 배지에서 "developer" -> "super_admin")
- `customer-home/client/src/pages/AdminStaffApprovals.tsx` (수정: isAuthorized 및 역할 표시에서 "developer" 제거)
- `customer-home/client/src/pages/AdminUserApproval.tsx` (수정: ROLE_LABELS, isAuthorized, isDev에서 "developer" 제거)

### 배치 산출물
- `_prod_batches/M56-D/REPORT.md` (신규)

---

## 3. 지시된 Grep 결과 원문

### (c) `grep -rn '"developer"' server client shared --include=*.ts --include=*.tsx | grep -v test | grep -v normalizeRole`
명령 실행 결과 (수정 대상 파일들 전수 0건 통과):
```
server/db/notifications.ts:34:    targetRoles: input.targetRoles ?? ["agent", "manager", "president", "developer"],
server/db/notifications.ts:56:  const isSuper = ["president", "developer", "super_admin"].includes(actor.role);
server/db/notifications.ts:124:    targetRoles: ["manager", "president", "developer"],
```
*(참고: `server/db/notifications.ts`는 아래 제4항과 같이 `owns` 범위 밖이므로 손대지 않고 보존함)*

### (5) `firestore.rules` developer 0건 검증
명령: `git grep -n "developer" firestore.rules`
결과:
```
(출력 없음, exit code 1 - 0건 일치)
```

### `trpc.ts` ARTIFACTS grep 검증
- `normalizeRole` 포함 여부: PASS
- `"developer"` 부재 검증: PASS (`git grep -n '"developer"' server/_core/trpc.ts` -> 0건)

---

## 4. 작업 중 발견했으나 고치지 않은 것 (범위 밖이라)

- **`customer-home/server/db/notifications.ts`**:
  - 라인 34, 56, 124에 `"developer"` 문자열이 포함되어 있으나, M56-D의 `owns` 계약에는 `server/db/` 디렉터리 중 `customer-home/server/db/admin.users.ts`만 명시되어 있으므로 계약을 엄격히 준수하여 수정하지 않고 보고함.

---

## 5. Vitest 케이스 수 전후 비교

- **전 (M56-C 완료 시점)**: 711 passed
- **후 (M56-D 완료 시점)**: 715 passed (+4 tests, `roles.normalize.test.ts` 추가)

---

## 6. Verify 명령 실행 결과

명령:
`cd customer-home && node scripts/check-artifacts.mjs M56-D && npm run build && npm run harness`
(Windows 환경: npm.cmd 실행)
Exit code: 0

마지막 20줄 원문:
```
  ✅ PASS : 의존성 보안 감사 (npm audit high 0건)
  ✅ PASS : 복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)
  ✅ PASS : 비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)
  ✅ PASS : 에이전트 친화 정적 셸 검사 (check-static-shell)

📌 2계층: 비즈니스 산식 & 보안 가드
  ✅ PASS : 파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)
  ✅ PASS : 4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)
  ✅ PASS : 무인증 요청 차단 (런타임 tRPC 호출)
  ✅ PASS : PIPA 전화번호 마스킹 (maskPhoneNumber)
  ✅ PASS : 렌탈 견적 산식 (computeRentalQuote)

📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 22개 게이트 중 22개 통과 / 0개 실패 (소요 시간: 43.44초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
