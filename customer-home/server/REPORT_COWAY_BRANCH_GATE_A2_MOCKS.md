# REPORT_COWAY_BRANCH_GATE_A2_MOCKS

## 1. 개요 및 계약 이행 결과
- **Intent**: A2 Leaf 뒤 남은 테스트 목 결함 정정 (테스트 6파일만 수정, 프로덕션 수정 0건).
  프로덕션이 `runTransaction`, `tx.getAll`, `tx.create`, `where().limit()`를 사용함에도 테스트 목 부재로 붉던 4개 파일과 껍데기 목(저장 0, exists: false 고정) 2개 파일을 **테스트 내 저장소(Map/배열)에서 실제로 읽고 쓰는 위임형 목**으로 전면 정정.
- **수정 파일 (owns 8개 일치)**:
  1. `customer-home/server/attendance.test.ts`
  2. `customer-home/server/branch.isolation.routers2.test.ts`
  3. `customer-home/server/branch.isolation.routers4.test.ts`
  4. `customer-home/server/portal.reissue.test.ts`
  5. `customer-home/server/consultations.dedupe.test.ts`
  6. `customer-home/server/crmDispatcher.test.ts`
  7. `customer-home/server/PROGRESS_A2_MOCKS.md`
  8. `customer-home/server/REPORT_COWAY_BRANCH_GATE_A2_MOCKS.md`
- **프로덕션 파일 수정**: 0건
- **Git Commit**: 계약 명세 준수(커밋 0, `git log --oneline -1` = `8b1f1f0` 유지, push 금지).

---

## 2. 세부 작업 내역 및 파일별 상세

### 1. `attendance.test.ts`
- **문제점**: `autoAssignLead`가 `firestore.runTransaction`을 호출하나 목에 `runTransaction`이 없어 `TypeError: firestore.runTransaction is not a function` 발생. 또한 `consultationRequests.doc(id).get` 부재 및 `users.where().limit()`가 항상 빈 배열을 반환함.
- **조치 사항**:
  - `firestore` 목에 위임형 `runTransaction: vi.fn(async (cb) => cb(tx))` 구현 (`get`, `set`, `update`, `create`, `getAll`을 ref/query의 자체 메서드로 위임).
  - `consultationRequests.doc(id)`에 `mockConsultationStore`를 읽는 `get` 및 `set`/`update` 추가. `where().where()` 체이닝에 `limit: () => ({ get })` 추가.
  - 상단에 `mockUserStore = new Map<string, any>()` 정의 및 `users.where(field, op, val).limit(n).get()`이 `mockUserStore`에서 일치하는 문서를 쿼리 스냅샷(`docs: [{ id, exists: true, data: () => data, ref }]`)으로 반환하도록 위임.
  - `onlyOnDuty` 테스트에 사용자/상담 데이터 시드 및 `leadStage === "consulting"`, `assignedAt instanceof Date` 단언 추가.
  - **변형 테스트 2건 추가**:
    1. 상담 상태가 `cancelled`로 시드된 경우: `assigned: false`, `reason: "invalid_state_transition"`, `assigneeId` 미부여.
    2. 배정 후보 상담원이 `status: "resigned"` 상태인 경우:
       - **코드 인용 및 판정 근거**: `server/db/autoAssign.ts:180`
         ```ts
         if (agentData?.role !== "agent" || (agentData?.status ?? "active") !== "active") {
           assignFailedReason = "agent_inactive_or_transferred";
           return;
         }
         ```
       - `listUsers` 목은 `status: "active"`인 고정 배열을 반환하므로 150행 후보 필터는 통과하지만, `runTransaction` 내부에서 `usersRef.where("openId", "==", bestAgent.openId).limit(1)`을 조회할 때 `mockUserStore`의 `status: "resigned"`가 조회되어 180행의 `agent_inactive_or_transferred`가 먼저 걸려 거부됨.
- **결과**: 3 tests -> 5 tests (100% PASS). 180 lines (200줄 규칙 준수).

---

### 2. `branch.isolation.routers2.test.ts`
- **문제점**: `leadSearch.bulkUpdate`가 `tx.getAll(...docRefs)`를 호출하나 목 tx에 `getAll`이 없어 `TRPCError: tx.getAll is not a function` 발생.
- **조치 사항**:
  - `vi.hoisted`에 `mockTxGetAll: vi.fn()` 추가 및 `runTransaction`의 tx에 `getAll: vi.fn(async (...refs) => { mockTxGetAll(refs.length); return Promise.all(refs.map((r) => tx.get(r))); })` 구현.
  - 4-3 테스트에 `mockTxGetAll` 호출 횟수(1) 및 인자(1), `mockUpdate`의 `status: "contacted"` 반영 단언 추가.
  - **변형 4-4 테스트 추가**:
    - `ids: ["lead-bd", "lead-none"]` 일괄 업데이트 시 `success: true`, `mockTxGetAll` 인자 2, `mockUpdate` 1회 호출.
    - **원리 및 검증 사실**: 사전 권한 검사 `assertLeadAccessById`는 `mockDoc`이 미존재 id에 대해서도 `exists: true`를 제공하므로 통과하지만, `leadSearch.ts:104-106`의 `tx.getAll` 스냅샷 처리 루프에서 `txDocMap`에 등록되지 않은 `lead-none`은 `snap.exists === false`로 판정되어 skip되며, 유효한 `lead-bd` 1건만 `tx.update` 됨.
- **결과**: 25 tests -> 26 tests (100% PASS). 200 lines (200줄 규칙 준수).

---

### 3. `branch.isolation.routers4.test.ts`
- **문제점**: `appointments.create`(`db/appointments.ts:68-102`)가 `.add()` 대신 `runTransaction` + `tx.create(docRef, payload)`를 사용하도록 개편되었으나, 목 `runTransaction`이 콜백을 실행하지 않는 더미 목이어서 생성이 발생하지 않고 `expect(mockAdd)` 단언이 실패(`Number of calls: 0`).
- **조치 사항**:
  - `vi.hoisted`에 `mockCreate: vi.fn()` 추가 및 `createdDocs = []` 저장소 배열 신설.
  - `runTransaction`을 콜백 실행 및 `tx.create`/`tx.set` 시 `createdDocs.push({ id: ref.id, ...data })`와 `mockCreate(ref, data)`를 호출하는 위임형 목으로 전환.
  - `createQuery()`에 `doc: (id?: string) => ({ id: id ?? "appt-new-999", get: async () => ({ exists: false, id: id ?? "appt-new-999", data: () => undefined }) })` 추가.
  - `mockAdd` 단언 6개를 `mockCreate` 단언으로 전환하고, 5번 테스트에 `mockAdd` 미호출 및 `createdDocs` 실제 데이터 검증 추가.
  - **변형 5b 테스트 추가**: `queryDocs`에 슬롯이 겹치는 기존 예약(`toDate()` 지원 Timestamp 목)을 시드하여 `CONFLICT` 발생, `mockCreate` 0회, `createdDocs.length === 0` 검증.
- **결과**: 8 tests -> 9 tests (100% PASS). 184 lines (200줄 규칙 준수).

#### 단언 전환 표 (-expect ↔ +expect)
| 대상 테스트 | 기존 단언 (-expect) | 신규 단언 (+expect) |
|---|---|---|
| 3. appointments.create (B지점 agentId) | `expect(mockAdd).not.toHaveBeenCalled()` | `expect(mockCreate).not.toHaveBeenCalled()` |
| 4. appointments.create (동일지점 타 agentId) | `expect(mockAdd).not.toHaveBeenCalled()` | `expect(mockCreate).not.toHaveBeenCalled()` |
| 5. appointments.create (manager 타 agent 생성 성공) | `expect(mockAdd).toHaveBeenCalledWith(expect.objectContaining({ branchId: "gangnam", agentId: "ag-gn-2", status: "scheduled" }))` | `expect(mockCreate).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ branchId: "gangnam", agentId: "ag-gn-2", status: "scheduled" }))`<br>`expect(mockAdd).not.toHaveBeenCalled()`<br>`expect(createdDocs.length).toBe(1)`<br>`expect(createdDocs[0].branchId).toBe("gangnam")`<br>`expect(createdDocs[0].agentId).toBe("ag-gn-2")` |
| 6. appointments.create (manager 타지점 agent) | `expect(mockAdd).not.toHaveBeenCalled()` | `expect(mockCreate).not.toHaveBeenCalled()` |
| 7. appointments.create (president 미존재 agent) | `expect(mockAdd).not.toHaveBeenCalled()` | `expect(mockCreate).not.toHaveBeenCalled()` |
| 8. appointments.create (president 퇴사 agent) | `expect(mockAdd).not.toHaveBeenCalled()` | `expect(mockCreate).not.toHaveBeenCalled()` |

---

### 4. `portal.reissue.test.ts`
- **문제점**: `routers/consultationPortal.ts:114`에서 `where("phone", "==", normPhone).limit(20).get()`을 호출하나 목 객체에 `limit()`이 누락되어 예외 발생 -> `catch { // Prevent enumeration }` 블록에 삼켜져 DB 업데이트가 누락되고 `stored.newPortalToken`이 `undefined`로 남아 단언 실패.
- **조치 사항**:
  - `where()` 반환 객체에 `limit: () => queryObj` 체이닝 메서드 추가.
  - 1번 테스트에 `expect(stored.newPortalToken.length).toBeGreaterThanOrEqual(32)` (`randomBytes(24).toString("base64url")`) 단언 추가.
- **결과**: 2 tests (100% PASS). 188 lines (200줄 규칙 준수).

---

### 5. `consultations.dedupe.test.ts`
- **문제점**: 기존 테스트가 통과 상태였으나 `tx.create: vi.fn()`으로 저장을 전혀 수행하지 않고 `leadGuards` 조회가 항상 `exists: false`를 반환하는 더미(껍데기) 목이었음.
- **조치 사항**:
  - 상단에 `txDocStore = new Map<string, any>()` 도입.
  - `runTransaction`의 tx에서 `create`/`set` 시 `txDocStore.set(ref.id, data)` 기록.
  - `tx.get`의 `_isDoc` 분기에서 **`txDocStore.has(refOrQuery.id)`를 우선 검사**하여 존재하는 경우 `{ exists: true, id: refOrQuery.id, data: () => txDocStore.get(refOrQuery.id) }` 반환.
  - `beforeEach` 및 반복 루프에 `txDocStore.clear()` 추가로 테스트 간 상태 오염 방지.
  - **변형 8번 테스트 추가**:
    - 동일 전화번호로 연속 2회 신청 시 첫 번째 신청이 `db/autoAssign.ts:126`에 의해 `tx.create(guardRef, ...)`로 `leadGuards` 문서를 `txDocStore`에 남김.
    - 두 번째 신청 시 `findDuplicateInTx` (`db/autoAssign.ts:34-39`)에서 `guardRef`가 감지되어 `isDuplicate: true` 및 첫 번째 id를 반환함을 검증.
- **결과**: 9 tests -> 10 tests (100% PASS). 200 lines (200줄 규칙 준수).

---

### 6. `crmDispatcher.test.ts`
- **문제점**: 기존 테스트에서 `consultationDoc(id).get`이 항상 `exists: false`를 반환하여 `db/crmDispatcher.ts:55-63`의 상태 전이 및 취소 검증 로직이 전혀 실행되지 않는 껍데기 목 상태였음.
- **조치 사항**:
  - `consultationDoc(id).get`이 상단 `consultationStore`를 참조하여 `{ exists: consultationStore.has(id), id, data: () => consultationStore.get(id) }`를 반환하도록 위임형 목으로 개편.
  - **변형 테스트 추가**: `consultationStore.set(id, { status: "cancelled" })` 시드 시 `db/crmDispatcher.ts:66`의 예외(`"이미 취소되거나 완료된 상담은 배정할 수 없습니다."`)가 정상 발생하여 `rejects.toThrow`로 거부되고, `mockSet`이 0회 호출됨을 단언.
- **결과**: 3 tests -> 4 tests (100% PASS). 135 lines (200줄 규칙 준수).

---

## 3. 검증 결과 요약

### 1) Vitest 6파일 실행 결과
```text
RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/crmDispatcher.test.ts (4 tests) 9ms
 ✓ server/attendance.test.ts (5 tests) 24ms
 ✓ server/portal.reissue.test.ts (2 tests) 9ms
 ✓ server/consultations.dedupe.test.ts (10 tests) 45ms
 ✓ server/branch.isolation.routers4.test.ts (9 tests) 12ms
 ✓ server/branch.isolation.routers2.test.ts (26 tests) 33ms

 Test Files  6 passed (6)
      Tests  56 passed (56)
   Start at  06:08:29
   Duration  3.86s
```

### 2) TypeScript 엄격 컴파일 검사
```text
$ npx tsc --noEmit -p .
Exit code: 0 (0 Errors)
```

### 3) 200줄 규칙 전수 검사
- `attendance.test.ts`: 180 lines (PASS)
- `branch.isolation.routers2.test.ts`: 200 lines (PASS)
- `branch.isolation.routers4.test.ts`: 184 lines (PASS)
- `portal.reissue.test.ts`: 188 lines (PASS)
- `consultations.dedupe.test.ts`: 200 lines (PASS)
- `crmDispatcher.test.ts`: 135 lines (PASS)

### 4) Git 상태 및 커밋 검증
- `git log --oneline -1`: `8b1f1f0` (커밋 0, push 안 함)
- `git diff --stat`: 계약된 6개 테스트 파일 및 PROGRESS/REPORT만 작업 완료.

---

## 4. 웹앱 보안 점검표 (Web App Security Review)
| 점검 항목 | 대상 파일:행 | 판정 | 근거 및 설명 |
|---|---|---|---|
| 1. 인증/인가 | `routers/consultationPortal.ts:105`, `routers/leadSearch.ts:68` | PASS | `managerProcedure`, `portalCustomerProcedure` 등 절차별 RBAC 및 지점 스코프 적용 확인 |
| 2. DB 격리 | `server/attendance.test.ts`, `server/branch.isolation.*` | PASS | 지점 간 리드 열람 차단 및 `assertLeadAccess` 3중 방어 검증 |
| 3. 시크릿/환경변수 | 수정 6개 테스트 파일 전체 | PASS | 하드코딩된 실제 시크릿 0건 (가상 토큰/시드값만 사용) |
| 4. 입력 검증 | `routers/consultationPortal.ts:107` | PASS | 전화번호 정규화 및 Zod 스키마 검증 준수 |
| 5. 멱등성 및 원자성 | `autoAssign.ts:126-127`, `appointments.ts:68-102` | PASS | `leadGuards` 및 Firestore `runTransaction`을 통한 원자적 생성 및 중복 차단 |
| 6. 남용 방지 | `portal.reissue.test.ts:109-110` | PASS | `reissue-ip`, `reissue-ph` 레이트리밋 및 재발급 즉시 무효화 방지 확인 |
| 7. 개인정보 보호 | `crmDispatcher.test.ts:113` | PASS | `phoneMasked: 010-****-5678` 마스킹 및 WORM 감사로그 기록 |
