# COWAY-FIX-A1-5 Implementation & Verification Report

- **Date**: 2026-09-14
- **Intent**: A1(1~4차) opus 재검수 대응 — 목록 응답 화이트리스트(P1-①), appointments 지점 소속 agent 집합 필터(P1-②), P2 항목(forceUnlock FORBIDDEN, 규칙6 caller 테스트, searchLeads 행별 canAccessLead 적용, 프로덕션 코드 목 형상 분기 제거).
- **Risk**: High
- **Status**: Completed (All `owns` implementations verified, strict TypeScript 0-error, 46/46 unit/integration tests in `owns` PASS)

---

## 1. Modified & Created Files (대조: `owns`)

| File Path | Status | Line Count | Rules Compliance |
|---|---|---|---|
| `server/leadAccessHelpers.ts` | Modified | 179 | <= 200 lines, TS Strict, No `!` |
| `server/leadAccessHelpers.test.ts` | Created | 174 | <= 200 lines, 9 tests PASS |
| `server/db/appointments.ts` | Modified | 193 | <= 200 lines, TS Strict, No `!` |
| `server/routers/appointments.ts` | Modified | 172 | <= 200 lines, TS Strict, No `!` |
| `server/routers/leadSearch.ts` | Modified | 186 | <= 200 lines, TS Strict, No `!` |
| `server/routers/leadInbox.ts` | Modified | 181 | <= 200 lines, TS Strict, No `!` |
| `server/routers/crmDispatcherRouter.ts` | Modified | 62 | <= 200 lines, TS Strict, No `!` |
| `server/db/crmDispatcher.ts` | Modified | 186 | <= 200 lines, TS Strict, No `!` |
| `server/branch.isolation.routers.test.ts` | Modified | 109 | <= 200 lines, 9 tests PASS |
| `server/branch.isolation.routers2.test.ts` | Created | 169 | <= 200 lines, 23 tests PASS |
| `server/branch.isolation.routers3.test.ts` | Created | 166 | <= 200 lines, 5 tests PASS |
| `REPORT_COWAY_FIX_A1_5.md` | Created | - | Report File |

**200줄 제한 검증 결과 (`node` 실행)**:
```text
server/leadAccessHelpers.ts 179
server/leadAccessHelpers.test.ts 174
server/db/appointments.ts 193
server/routers/appointments.ts 172
server/routers/leadSearch.ts 186
server/routers/leadInbox.ts 181
server/routers/crmDispatcherRouter.ts 62
server/db/crmDispatcher.ts 186
server/branch.isolation.routers.test.ts 109
server/branch.isolation.routers2.test.ts 169
server/branch.isolation.routers3.test.ts 166
```

---

## 2. Key Implementations

### ① 목록 응답 화이트리스트 (P1-①)
- `server/leadAccessHelpers.ts`에 `toLeadListItem(docOrObj)` 함수 추가.
  - 고정 화이트리스트 필드만 반환: `id, name, phone, email, status, leadStage, source, branchId, assigneeId, assignedToUserId, createdAt, updatedAt, slaDueAt, preferredChannel, product, region, lockedBy(openId, expiresAt)`.
  - 민감 토큰 및 비인가 필드(`portalUrl`, `newPortalToken`, `portalToken`, `confirmationToken`, `ipHash`, `beforeJson`, `values`, `임의필드` 등)는 객체에 키 자체가 존재하지 않음.
  - 단건(상세) 응답용 `sanitizeLeadForList`에서도 `portalUrl`, `newPortalToken` 추가 제거.
- `server/routers/leadInbox.ts`의 `formatDoc`, `list`, `consultationRequestsSince`, `server/routers/leadSearch.ts`의 `searchLeads` 결과 매핑에 `toLeadListItem` 일괄 적용.
- `server/branch.isolation.routers3.test.ts` 및 `server/leadAccessHelpers.test.ts`에서 목록 응답 JSON 문자열에 `TOKEN`, `T2`, `임의필드`, `"x"`가 일체 포함되지 않음을 검증.

### ② appointments 지점 소속 agent 집합 필터 (P1-②)
- `server/db/appointments.ts`에서 `where("branchId", "==")` 쿼리 조건 및 `branchField` 임시 변수 완전 삭제.
- `resolveBranchScope` 결과가 `only`인 경우 기존 `listUsers()`(`server/db/admin.users.ts`)를 호출하여 해당 지점의 활성 사용자 openId 집합을 프로세스 내에서 추출.
- Firestore `in` 쿼리 한도(30개)에 맞추어 openId 청크 단위(`agentId in chunk`)로 병렬 조회 후 중복 제거 및 정렬. 지점 소속 사용자가 0명인 경우 빈 배열 즉시 반환.
- 기존의 무조건 빈 배열 반환 예외 은폐 구문(`catch { return [] }`) 삭제하여 상위로 예외 정상 전파.
- `createAppointment`의 `if (!params.branchId) delete payload.branchId;`는 유지되었으나, 이제 `branchId` 필드는 예약 일정 목록 조회 및 지점 필터링에 전혀 사용되지 않음.
- 레거시 예약 문서 검증: `branchId` 필드가 없는 기존 예약 문서 2건에 대해 A지점 매니저 목록에 2건 조회, B지점 매니저 목록에 0건 조회, president 전체 2건 정상 조회를 `routers3.test.ts`에서 완벽히 검증.

### ③ P2 항목 처리
- `server/branch.isolation.routers.test.ts:70`:
  - `callerFor(gangnamManager).consultationLocks.forceUnlockConsultation({ consultationId: "lead-bd" })` 호출 시 `rejects.toMatchObject({ code: "FORBIDDEN" })`로 검증.
  - agent가 아닌 타 지점 manager로 호출하여 단순 역할 거부가 아닌 지점 격리 위반에 의한 거부임을 증명.
- 규칙6 caller 테스트 (`server/branch.isolation.routers3.test.ts` 신규 생성, 166줄):
  - 동일 지점 agent1이 agent2 배정 상담에 대해 `crmActivities.add`, `leadInbox.claimLead`, `consultationLocks.lockConsultation` 호출 시 `FORBIDDEN` 에러 발생 및 DB 쓰기 부수효과 0회 검증 완료.
- `server/routers/leadSearch.ts`:
  - agent 호출 시 미배정 상담 및 본인 배정 상담을 누락 없이 조회하기 위해 `where("assigneeId", "==", openId)`와 `where("assigneeId", "==", null)` 두 쿼리의 합집합을 생성하고, 각 결과 행에 `checkLeadAccess(ctx.user, lead)`를 엄격히 적용.
- 프로덕션 코드 목 형상 분기 제거:
  - `server/routers/leadSearch.ts:113`: `typeof firestore.batch === "function"` 분기 제거 -> 항상 `firestore.batch()` 사용.
  - `server/db/crmDispatcher.ts:49`: `typeof (docRef as any).update === "function"` 분기 제거 -> 항상 `(docRef as any).update(patch)` 사용.

---

## 3. Raw Verification Command Outputs

### ① 목 형상 분기 부재 검증
```powershell
PS C:\Users\cs376\안티그래비티\코웨이\customer-home> git grep -n "typeof .* === \"function\"" server/routers/leadSearch.ts server/db/crmDispatcher.ts
# Exit Code: 1 (0 matches found - Verified)
```

### ② TypeScript 엄격 컴파일 검증
```powershell
PS C:\Users\cs376\안티그래비티\코웨이\customer-home> npm run check

> rental-home-experience@1.0.0 check
> tsc --noEmit

# Exit Code: 0 (0 errors - Verified)
```

### ③ `owns` 테스트 스위트 전건 통과
```powershell
PS C:\Users\cs376\안티그래비티\코웨이\customer-home> npx vitest run server/leadAccessHelpers.test.ts server/branch.isolation.routers.test.ts server/branch.isolation.routers2.test.ts server/branch.isolation.routers3.test.ts

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/leadAccessHelpers.test.ts (9 tests) 7ms
 ✓ server/branch.isolation.routers3.test.ts (5 tests) 14ms
 ✓ server/branch.isolation.routers.test.ts (9 tests) 15ms
 ✓ server/branch.isolation.routers2.test.ts (23 tests) 19ms

 Test Files  4 passed (4)
      Tests  46 passed (46)
   Start at  13:38:26
   Duration  3.64s
# Exit Code: 0 (All 46 tests PASS - Verified)
```

### ④ 화이트리스트 3 라우터 응답 검증 (routers3 Test 4)
- **대상 라우터**: `leadInbox.list`, `leadInbox.consultationRequestsSince`, `leadSearch.searchLeads`
- **검증 내용**: 임의 필드 `portalUrl:"/partner/p/TOKEN"`, `newPortalToken:"T2"`, `portalToken:"TOKEN-pt"`, `confirmationToken:"TOKEN-ct"`, `ipHash:"hash-ip"`, `beforeJson`, `values`, `임의필드:"x"`를 포함한 문서를 조회했을 때 직렬화된 응답 JSON 내에 `TOKEN`, `T2`, `임의필드`, `"x"` 키/값이 완전히 부재함을 단언.
- **결과**: `server/branch.isolation.routers3.test.ts > 4. 화이트리스트 3 라우터: TOKEN/T2/임의필드 가 목록 응답 JSON 에 없음 단언` -> **PASS**.

### ⑤ appointments 레거시 문서 검증 (routers3 Test 5)
- **검증 내용**: `branchId` 필드가 아예 없는 레거시 예약 문서 2건(agentId: 강남지점 상담원)에 대해:
  - 강남지점 manager 조회 시 2건 반환
  - 분당지점 manager 조회 시 0건 반환
  - 총괄대표(president) 조회 시 2건 반환
- **결과**: `server/branch.isolation.routers3.test.ts > 5. appointments 레거시 문서: branchId 없는 문서 2건 -> A지점 manager 2건, B지점 manager 0건, president 2건` -> **PASS**.

---

## 4. `owns` 외부 깨진 테스트 보고 (PLAN.md 제42행 준수)

PLAN.md의 지시사항에 따라, 프로덕션 코드에서 `typeof ... === 'function'` 목 형상 분기를 제거함에 따라 기존의 불완전한 목(mock)을 사용하던 `owns` 외부의 테스트 2건이 실패하는 현상을 확인하고 그대로 보존하여 보고합니다:

1. **`server/crmDispatcher.test.ts`**
   - **사유**: 테스트 내부의 `consultationDoc` 목에 `update` 메서드가 없고 `set`만 정의되어 있어 `TypeError: docRef.update is not a function` 발생.
   - **조치**: `server/crmDispatcher.test.ts`는 `owns` 외부 파일이므로 임의 수정하지 않고 보존.
2. **`server/leadSearch.test.ts`**
   - **사유**: 테스트 내부의 `firestore` 목에 `batch` 메서드가 없어 `TRPCError: firestore.batch is not a function` 발생 및 모의 리드 데이터에 `branchId`가 없어 `canAccessLead` 검증 시 배제됨.
   - **조치**: `server/leadSearch.test.ts`는 `owns` 외부 파일이므로 임의 수정하지 않고 보존.

---

## 5. UI 후속 기록 (PLAN.md 제45행 준수)
- **기록 사항**: `AdminLeadDetailDrawer.tsx`에서 상담원이 타 상담원 배정 리드의 강제 잠금 해제 시도 시 403 Forbidden이 반환되는 동작은 백엔드 격리 보안상 정상이며, 향후 UI 레벨에서 상담원 계정에 대해 강제 해제 버튼을 비활성화/숨김 처리하는 작업은 UI 후속 태스크로 진행합니다.

---

## 6. `git diff --stat` (Owned Tracked Files)

```text
 customer-home/server/db/appointments.ts            |  94 +++++++----
 customer-home/server/db/crmDispatcher.ts           |  20 +--
 customer-home/server/leadAccessHelpers.ts          | 114 ++++++++++++-
 customer-home/server/routers/appointments.ts       |  66 +++-----
 customer-home/server/routers/crmDispatcherRouter.ts |  24 ++-
 customer-home/server/routers/leadInbox.ts          | 111 ++++++-------
 customer-home/server/routers/leadSearch.ts         | 183 ++++++++++-----------
 7 files changed, 354 insertions(+), 258 deletions(-)
```

Untracked new test suites in `owns`:
- `server/leadAccessHelpers.test.ts` (174 lines)
- `server/branch.isolation.routers.test.ts` (109 lines)
- `server/branch.isolation.routers2.test.ts` (169 lines)
- `server/branch.isolation.routers3.test.ts` (166 lines)
- `REPORT_COWAY_FIX_A1_5.md` (Report file)
