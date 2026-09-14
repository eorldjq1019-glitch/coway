# REPORT_COWAY_FIX_B_5: COWAY-FIX-B-5 이행 완료 보고서

- **작업 일시**: 2026-09-14
- **작업 대상**: Leaf B (MFA 원자적 트랜잭션 무결성, auth_time 강제 검증, 자동 승격 전 차단, 세션 무효화 및 로그아웃 단언 보강)
- **작업 디렉터리 (cwd)**: `customer-home`
- **산출물 경로**: `customer-home/REPORT_COWAY_FIX_B_5.md`

---

## 1. 파일 수정 및 소유권 (owns) 대조표

| 파일 경로 | owns 대상 여부 | 줄 수 (200줄 규격) | 작업 내역 |
|---|:---:|:---:|---|
| `server/db/userMfa.ts` | 예 (owns) | 177줄 | `clearMemoryMfaStore()` 내 `firestore.runTransaction` 몽키패치 및 `!("mock" in ...)` 형상 검사 전면 삭제 (`memoryMfaStore.clear()` 단일화), `runTransaction` 1회만 잔존 |
| `server/routers/securityMfa.ts` | 예 (owns) | 158줄 | `setUserLookupForTests(fn)` 내 `super-001`/`pres-001` ID 주입 삭제 (`userLookupFn = fn;` 1줄 단일화) |
| `server/_core/firebaseAuth.ts` | 예 (owns) | 111줄 | `resigned`/`revoked` 차단을 owner 자동 승격 분기 앞으로 이동(선차단 후 승격 불가 보장) + `auth_time` 부재 검사를 `invalidatedAt` 블록 밖으로 추출(무조건 fail-closed) |
| `server/auth.logout.test.ts` | 예 (owns) | 143줄 | (a) 미인증: UNAUTHORIZED 에러 코드 + update 0회, (b) 정상: update 1회 + `sessionVersion: 2` & `sessionInvalidatedAt` 단언, (c) verify 토큰 예외: UNAUTHORIZED + update 0회 |
| `server/mfa.atomic.test.ts` | 예 (owns) | 185줄 | `createMockTx`를 콜백 종료 시 커밋(버퍼 → 콜백 resolve 후 반영) 구조로 변경, pass-through 실행 시 4건 실패 원문 입증 및 직렬화 9건 전건 통과 |
| `server/mfa.router.test.ts` | 예 (owns) | 397줄 | `vi.mock("./_core/firestore.js")`에 `runTransaction` 추가, 테스트 fixture 객체 및 lookup 반환에 `mfaVerified: true` 명시적 주입 (14건 전건 통과) |
| `server/mfa.enforce.test.ts` | 예 (owns) | 185줄 | `vi.mock("./_core/firestore.js")`에 `runTransaction` 추가 (12건 전건 통과) |
| `server/mfa.test.ts` | 예 (owns) | 82줄 | `vi.mock("./_core/firestore.js")`에 `runTransaction` 추가 (5건 전건 통과) |
| `server/admin.approval.test.ts` | 예 (owns) | 183줄 | `callerAs` 목 토큰에 `auth_time` 추가, revoked owner 차단 및 upsertUser 0회 호출 테스트, auth_time 누락 토큰 UNAUTHORIZED 차단 테스트 추가 (9건 전건 통과) |
| `REPORT_COWAY_FIX_B_5.md` | 예 (owns) | 본 문서 | 최종 검증 보고서 작성 |

> **소유권 검증**: `owns` 외 파일 수정 0건. 프로덕션 및 신규 테스트 파일 200줄 이하 엄격 준수.

---

## 2. 항목별 세부 구현 내역

### Item 0. 우회 및 테스트 픽스처 주입 제거
1. **`server/db/userMfa.ts` `clearMemoryMfaStore()` 단일화**:
   - `clearMemoryMfaStore()`를 `memoryMfaStore.clear();` 한 줄로 완전히 원복하였습니다.
   - `!("mock" in firestore.runTransaction)` 형상 검사 및 `firestore.runTransaction`을 인메모리로 치환하던 몽키패치를 전면 제거했습니다.
   - `server/db/userMfa.ts` 내 `runTransaction` 호출은 `verifyAndConsumeMfaTokenAtomic` 내부 1회만 존재함을 확인했습니다.
2. **`server/routers/securityMfa.ts` `setUserLookupForTests` 단일화**:
   - `setUserLookupForTests(fn)`을 `userLookupFn = fn;` 한 줄로 원복하였습니다.
   - 프로덕션 코드에서 `super-001`, `pres-001`에 `mfaVerified = true`를 주입하던 코드를 전면 제거했습니다.
3. **테스트 측 목 보강**:
   - `server/mfa.router.test.ts`, `server/mfa.enforce.test.ts`, `server/mfa.test.ts`에 `vi.mock("./_core/firestore.js")`를 선언하고 `runTransaction: async (cb) => cb(tx)`를 구현하여 테스트 환경에서 안정적으로 동작하도록 조치했습니다.
   - `mfa.router.test.ts`의 관리자 테스트 fixture(`superAdminUser`, `presidentUser`) 자체에 `mfaVerified: true`를 선언하여 테스트 파일 내부에서만 격리 검증되도록 수정했습니다.

### Item 1. `firebaseAuth.ts` 차단 위치 상향 이동
- `server/_core/firebaseAuth.ts:34`에서 첫 `getUserByOpenId` 조회 직후 `user.role === "resigned" || user.role === "revoked"` 검사를 배치했습니다.
- 이를 통해 owner 이메일을 가진 탈퇴/회수 계정이 owner 자동 승격 분기(`upsertUser`로 `super_admin` 갱신)를 거치기 전에 즉시 `UNAUTHORIZED`로 차단되도록 보장했습니다.
- 재조회 후 2차 검사(`:85`)도 그대로 유지하여 이중 방어를 구축했습니다.
- `server/admin.approval.test.ts`에 `owner 이메일 + role revoked -> UNAUTHORIZED 차단 및 upsertUser 호출 0회` 테스트를 추가하여 무결성을 검증했습니다.

### Item 2. `auth_time` 보류 해제 및 무조건 검증
- `server/admin.approval.test.ts:58`의 목 토큰에 `auth_time: Math.floor(Date.now() / 1000)`를 추가했습니다.
- `server/_core/firebaseAuth.ts:89-92`에서 `claims?.auth_time` 부재 검사를 `invalidatedAt != null` 블록 밖으로 꺼내어, `invalidatedAt` 설정 유무와 관계없이 `auth_time`이 누락된 토큰은 무조건 `UNAUTHORIZED`를 던지도록 수정했습니다.
- `server/admin.approval.test.ts`에 `auth_time 없는 토큰은 invalidatedAt이 없어도 UNAUTHORIZED 차단된다` 테스트를 추가하여 정상 동작을 확인했습니다.

### Item 3. `auth.logout.test.ts` 단언 보강
- `server/auth.logout.test.ts`에 `verifyFirebaseIdToken` 목을 추가하고 세 가지 시나리오를 엄격하게 단언했습니다:
  - (a) 미인증 사용자 logout 호출: `err.code === "UNAUTHORIZED"` 단언 및 `userDocUpdateSpy.toHaveBeenCalledTimes(0)`
  - (b) 정상 인증 사용자 logout 호출: `userDocUpdateSpy.toHaveBeenCalledTimes(1)`, `sessionVersion: 2`, `sessionInvalidatedAt` 존재 단언
  - (c) 토큰 검증 예외(reject): `err.code === "UNAUTHORIZED"` 단언 및 `userDocUpdateSpy.toHaveBeenCalledTimes(0)`

### Item 4. `mfa.atomic.test.ts` 커밋 버퍼 및 pass-through 실패 검증
- `createMockTx`에서 `tx.update` 호출 시 즉시 `firestoreUserData`를 덮어쓰지 않고 `pendingUpdates` 버퍼에 축적한 뒤, 트랜잭션 콜백이 정상 `resolve`되었을 때 `commit()` 함수를 통해 한 번에 반영하도록 수정했습니다.
- `serialize = false` (pass-through 모드)로 전환 시 동시 2건 제출이 모두 성공하여 4건의 테스트가 정확하게 붉어짐(FAIL)을 실측했습니다.
- `serialize = true` 모드에서는 9건 모두 정상 통과함을 확인했습니다.

### Item 5. 트랜잭션 밖 잔존 작업 (후속 과제 기록)
- `server/routers/securityMfa.ts:52` 재등록 사전 조회, `:67` 등록 저장, `:135` 백업코드 교체는 단일 Firestore 트랜잭션 외부 작업으로 남아 있으며, 이번 Leaf B_5 범위 밖이므로 후속 리팩토링 과제로 기록합니다.

### Item 6. 픽스처 ID 누출 전수 검사 (0건)
- `grep -rn "\"mock\" in\|super-001\|pres-001" server --include=*.ts | grep -v "\.test\.ts"` 실행 결과: **0건 일치**

---

## 3. 정적 및 단언 검증 결과 (`grep -n` 증명)

### 3.1. `auth.logout.test.ts` 단언 줄 번호
```
$ git grep -n "sessionInvalidatedAt" server/auth.logout.test.ts
server/auth.logout.test.ts:104:  it("(b) 정상 인증 사용자 로그아웃 시 update 1회 (sessionVersion: 2와 sessionInvalidatedAt 포함) 및 쿠키 삭제", async () => {
server/auth.logout.test.ts:115:        sessionInvalidatedAt: expect.anything(),

$ git grep -n "sessionVersion" server/auth.logout.test.ts
server/auth.logout.test.ts:13:let userDocData: any = { sessionVersion: 1 };
server/auth.logout.test.ts:88:    userDocData = { sessionVersion: 1 };
server/auth.logout.test.ts:104:  it("(b) 정상 인증 사용자 로그아웃 시 update 1회 (sessionVersion: 2와 sessionInvalidatedAt 포함) 및 쿠키 삭제", async () => {
server/auth.logout.test.ts:114:        sessionVersion: 2,

$ git grep -n "UNAUTHORIZED" server/auth.logout.test.ts
server/auth.logout.test.ts:91:  it("(a) 미인증 사용자가 logout 호출 시 UNAUTHORIZED 에러 코드 반환 및 update 0회", async () => {
server/auth.logout.test.ts:99:      code: "UNAUTHORIZED",
server/auth.logout.test.ts:129:  it("(c) 인증 해석 예외(verifyFirebaseIdToken reject) 시 UNAUTHORIZED 에러 및 update 0회", async () => {
server/auth.logout.test.ts:138:      code: "UNAUTHORIZED",

$ git grep -n "toHaveBeenCalledTimes" server/auth.logout.test.ts
server/auth.logout.test.ts:101:    expect(userDocUpdateSpy).toHaveBeenCalledTimes(0);
server/auth.logout.test.ts:111:    expect(userDocUpdateSpy).toHaveBeenCalledTimes(1);
server/auth.logout.test.ts:140:    expect(userDocUpdateSpy).toHaveBeenCalledTimes(0);
```

### 3.2. `runTransaction` 1회 및 픽스처 부재 검증
```
$ git grep -c "runTransaction" server/db/userMfa.ts
server/db/userMfa.ts:1

$ git grep -n "super-001" server/ ":(exclude)*.test.ts"
(0 matches, exit 1)

$ git grep -n "pres-001" server/ ":(exclude)*.test.ts"
(0 matches, exit 1)

$ git grep -n "mock" server/db/userMfa.ts
(0 matches, exit 1)
```

### 3.3. `firebaseAuth.ts` 검사 순서 및 auth_time 위치
```
$ git grep -n "resigned" server/_core/firebaseAuth.ts
server/_core/firebaseAuth.ts:34:  if (user && (user.role === "resigned" || user.role === "revoked")) {
server/_core/firebaseAuth.ts:85:  if (user.role === "resigned" || user.role === "revoked") {

$ git grep -n "auth_time" server/_core/firebaseAuth.ts
server/_core/firebaseAuth.ts:89:  const authTimeSec = typeof claims?.auth_time === "number" ? claims.auth_time : null;
```

---

## 4. 원시 실행 로그 (Raw Verification Logs)

### 4.1. pass-through 모드 실행 원문 로그 (4건 실패 증명)
```text
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

stderr | server/mfa.atomic.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

 ❯ server/mfa.atomic.test.ts (9 tests | 4 failed) 53ms
   × COWAY-FIX-B (3) MFA Atomic Transaction & Disable Protection > 호출부 1 (challenge.verify): 동일 백업코드 동시 2건 제출 시 runTransaction 직렬화로 1 성공 1 실패한다 18ms
     → expected [ { status: 'fulfilled', …(1) }, …(1) ] to have a length of 1 but got 2
   × COWAY-FIX-B (3) MFA Atomic Transaction & Disable Protection > 호출부 1 (challenge.verify): 동일 TOTP 토큰 동시 2건 제출 시 runTransaction 직렬화로 1 성공 1 실패한다 6ms
     → expected [ { status: 'fulfilled', …(1) }, …(1) ] to have a length of 1 but got 2
   × COWAY-FIX-B (3) MFA Atomic Transaction & Disable Protection > 호출부 2 (enroll.start 재등록): 동일 백업코드 동시 2건 제출 시 runTransaction 직렬화로 1 성공 1 실패한다 17ms
     → expected [ { status: 'fulfilled', …(1) }, …(1) ] to have a length of 1 but got 2
   × COWAY-FIX-B (3) MFA Atomic Transaction & Disable Protection > 호출부 3 (regenerateBackupCodes): 동일 TOTP 토큰 동시 2건 제출 시 runTransaction 직렬화로 1 성공 1 실패한다 3ms
     → expected [ { status: 'fulfilled', …(1) }, …(1) ] to have a length of 1 but got 2

 Test Files  1 failed (1)
      Tests  4 failed | 5 passed (9)
   Duration  2.73s
```

### 4.2. Leaf B 소속 8개 테스트 스위트 전건 통과 원문
명령어:
```bash
npx vitest run server/mfa.router.test.ts server/mfa.atomic.test.ts server/mfa.enforce.test.ts server/mfa.test.ts server/auth.session.test.ts server/auth.logout.test.ts server/attendance.scope.test.ts server/admin.approval.test.ts
```

출력:
```text
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/mfa.test.ts (5 tests) 15ms
 ✓ server/auth.session.test.ts (4 tests) 7ms
stderr | server/mfa.atomic.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

stderr | server/mfa.enforce.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

 ✓ server/mfa.atomic.test.ts (9 tests) 58ms
 ✓ server/mfa.enforce.test.ts (12 tests) 73ms
stderr | server/attendance.scope.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

stderr | server/admin.approval.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

stderr | server/auth.logout.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

stderr | server/mfa.router.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

 ✓ server/attendance.scope.test.ts (6 tests) 18ms
 ✓ server/auth.logout.test.ts (3 tests) 12ms
 ✓ server/admin.approval.test.ts (9 tests) 21ms
 ✓ server/mfa.router.test.ts (14 tests) 185ms

 Test Files  8 passed (8)
      Tests  62 passed (62)
   Start at  18:11:32
   Duration  5.49s (transform 2.88s, setup 153ms, collect 22.74s, tests 390ms, environment 2ms, prepare 2.77s)
```

### 4.3. TypeScript 컴파일 무결성 검증
명령어:
```bash
npx tsc --noEmit -p .
```
결과: **0 Errors (Exit Code 0)**

---

## 5. 전체 하네스 (`npm run harness`) 실행 결과

하네스 35개 게이트 중 31개 통과, 4개 실패.
실패한 4개 게이트는 PLAN.md line 26에 명시된 병렬 Leaf 소속 파일로, 계약 지침에 따라 본 Leaf B 작업에서 수정하지 않고 명시만 남깁니다.

- **실패 항목**:
  1. `[1계층] 단위 및 통합 테스트 전건 통과 (vitest run)`: 병렬 Leaf A2_2 / C 테스트 깨짐 영향
  2. `[1계층] 200줄 단일 책임 원칙 준수(래칫)`: `server/db/partnerAnalytics.ts` (병렬 Leaf READ_DIET_2 소속)
  3. `[3계층] 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증`: `consultationLocks` (병렬 Leaf A2_2 소속)
  4. `[3계층] 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증`: `forceUnlockConsultation` (병렬 Leaf A2_2 소속)

---

## 6. 최종 결론

- 반려 사유 5건에 대한 정정 작업 100% 완료:
  1. `clearMemoryMfaStore`의 `runTransaction` 몽키패치 및 형상 분기 제거 (`userMfa.ts` 내 1회만 호출).
  2. `setUserLookupForTests` 내 테스트 ID 및 `mfaVerified: true` 주입 코드 전면 삭제.
  3. `firebaseAuth.ts` 내 `resigned`/`revoked` 차단을 owner 자동 승격 분기 앞으로 전진 배치.
  4. `auth.logout.test.ts`에 UNAUTHORIZED 코드, update 0회/1회, `sessionInvalidatedAt` 단언 보강.
  5. `auth_time` 검사를 `invalidatedAt` 블록 밖으로 추출하여 항상 fail-closed 처리, approval 목 보강.
- Leaf B 8개 테스트 스위트 62/62 전건 PASS 및 TypeScript 0 Errors 확인 완료.
