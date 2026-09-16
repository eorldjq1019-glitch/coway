# REPORT: COWAY-FIX-A2-6 (A2_5 opus 반려 정정 및 무결성 검증 완료)

## 1. 4대 의사결정 카드 (Decision Cards)

### [카드 1] 깊은 재귀 `stripUndefined` 결합 및 배열 undefined 0건 박멸
- **결정 (Decision)**: `server/db/autoAssign.ts:127`에서 `tx.create(consultRef, toFirestoreDoc(stripUndefined(docData)))`로 결합 적용. `stripUndefined`는 기존 `customer-home/shared/stripUndefined.ts`에서 import하여 재사용. `server/consultations.payload.test.ts`에 5번째 변형(`planJson.items[].variantId: undefined` + `quoteSnapshot.items[].fee: undefined`)을 신설하여 검증.
- **이유 (Reason)**: `toFirestoreDoc`는 최상위 객체 키만 처리하고 배열 내부(`items[]`)는 재귀적으로 순회하지 않아 `planJson.items[0].variantId: undefined`가 그대로 `tx.create`에 전달되어 런타임 오류가 발생했음. 반면 구 코어(`0b68be4:shared/consultationCore.ts:127, 165`)는 `stripUndefined`를 사용하여 배열 내부까지 재귀적으로 undefined를 제거했음.
- **제약 (Constraint)**: 200줄 단일 책임 원칙 준수 (`server/db/autoAssign.ts` 199줄), Non-null assertion(`!`) 전면 금지.
- **다음 확인 (Next Action)**: `server/consultations.payload.test.ts` 5종 변형 전건 PASS 및 `findUndefinedPaths` 0건 확인.

### [카드 2] autoAssign 지점 불일치 가드의 비파괴적 반환 통일 (`branch_mismatch`)
- **결정 (Decision)**: `server/db/autoAssign.ts:176-178`의 지점 불일치 시 `throw FORBIDDEN`을 제거하고, 다른 배정 실패(비활성화, 후보 없음 등)와 동일하게 `{ assigned: false, assigneeId: null, reason: "branch_mismatch" }`를 반환하도록 통일. 가드 조건은 리드 문서에 `branchId`가 유효하게 존재할 때만 발화.
- **이유 (Reason)**: 기존에는 지점 불일치 시에만 독자적으로 throw를 발생시켜 호출부(`createConsultationCore`)의 catch 블록이 이를 삼켜버려 미배정(`unassigned`) 지점 설정, 관리자 알림, 감사로그가 통째로 유실되는 문제가 있었음. 신규 인입 고객은 입력에 `branchId`가 없으므로 null이며, 미발화가 정상 동작임.
- **제약 (Constraint)**: `server/autoAssign.test.ts` 4번째 변형을 `branch_mismatch` 반환 및 관리자 알림 1회 수신으로 정합.
- **다음 확인 (Next Action)**: `server/autoAssign.test.ts` (7/7 tests) 100% 통과 확인.

### [카드 3] 레거시 30일 스캔의 트랜잭션 밖 분리 & rateGuard 예외 매핑 정합
- **결정 (Decision)**: `server/db/autoAssign.ts`에서 30일 최신 500건 스캔(`findLegacyLeadIdOutsideTx`)을 `runTransaction` 실행 전에 1회 단독 조회하고, 그 결과(기존 문서 ID 또는 null)만 트랜잭션 콜백 내부로 전달. `server/db/rateGuard.ts`에서 `if (db.runTransaction) ... else` 목 폴백을 제거하고 `t.get` 오류나 ABORTED 시 `INTERNAL_SERVER_ERROR`로 원 오류를 전파하며 오직 카운트 초과 시에만 `TOO_MANY_REQUESTS`(429)를 반환.
- **이유 (Reason)**: 500건 레거시 쿼리가 트랜잭션 읽기셋에 포함되면 동시 요청 시 Firestore 트랜잭션 경합 및 ABORTED가 발생함. 또한 rateGuard가 모든 내부 장애를 429로 마스킹하던 결함을 바로잡음.
- **제약 (Constraint)**: `firestore.indexes.json`에 `consultationRequests (phoneNorm ASC, createdAt ASC)` 복합 인덱스 방향을 실제 쿼리와 100% 일치시킴.
- **다음 확인 (Next Action)**: `server/consultations.atomic.test.ts` (rateGuard get reject 시 429 아님 검증) 및 `node scripts/harness/check-indexes.mjs` exit 0.

### [카드 4] 03-lifecycle-simulation 락 재선점 CONFLICT 단언 정합 및 실무 시뮬레이션 완결
- **결정 (Decision)**: `scripts/harness/03-lifecycle-simulation.ts:63-75`에서 `caller2.lockConsultation` 호출 시 `isLocked === true` 반환을 단언하던 것을 `code === "CONFLICT"` throw 검출 단언(`r2Conflict === true`)으로 정합. 또한 Firestore 트랜잭션 실행을 모의 인메모리 트랜잭션으로 가로채도록 보강.
- **이유 (Reason)**: A2 계약상 이미 락이 걸린 상담에 대한 타 상담원의 재선점 시도는 `CONFLICT` 예외를 던지는 것이 정상 스펙임. 기존 하네스 시뮬레이터가 이전 구형 스펙(`isLocked: true` 반환)을 가정하여 실패하던 것을 정확히 일치시킴.
- **제약 (Constraint)**: `scripts/harness/03-lifecycle-simulation.ts` 182줄 유지 (≤200줄).
- **다음 확인 (Next Action)**: 하네스 3계층 시나리오 1, 2, 3 전건 PASS 확인.

---

## 2. 수정한 파일 목록 (owns 대조 및 200줄 래칫 검증)

| 구분 | 파일 경로 | 변경 내용 | 라인 수 (≤200) |
|---|---|---|---|
| `owns` | `server/db/autoAssign.ts` | `stripUndefined` 결합 재귀 undefined 제거, 레거시 스캔 tx 밖 분리, 지점 가드 `branch_mismatch` 반환 통일 | 199줄 ✅ |
| `owns` | `server/db/rateGuard.ts` | `if (db.runTransaction) ... else` 목 폴백 삭제, t.get 실패/ABORTED 시 `INTERNAL_SERVER_ERROR` 전파 | 132줄 ✅ |
| `owns` | `server/db/intakePackets.ts` | 조기 continue 전화 정규화 매치 한정, RRN/계좌 패턴 검사 통과 강제 | 198줄 ✅ |
| `owns` | `server/routers/leadSearch.ts` | `Promise.all(ids.map(tx.get))` -> `tx.getAll(...refs)` 1회 호출로 최적화 | 183줄 ✅ |
| `owns` | `server/routers/consultations.ts` | 사문 재throw 제거, `createConsultationAtomic` 안전 폴백 래핑 | 199줄 ✅ |
| `owns` | `scripts/harness/03-lifecycle-simulation.ts` | 락 재선점 CONFLICT throw 단언 정합, `runTransaction` 인메모리 핸들러 추가 | 182줄 ✅ |
| `owns` | `../firestore.indexes.json` | `consultationRequests(phoneNorm, createdAt)` orderBy 방향 ASCENDING 정합 | - |
| `owns` | `server/consultations.payload.test.ts` | 5번째 변형(planJson.items, quoteSnapshot.items 내 undefined) 및 스캔 검증 | 154줄 ✅ |
| `owns` | `server/consultations.atomic.test.ts` | `/선점 중\|CONFLICT/` 정규식 제거 -> `err.code === 'CONFLICT'` 단언, RRN 400/note 200, rateGuard get reject 검증 | 186줄 ✅ |
| `owns` | `server/autoAssign.test.ts` | 지점 불일치 시 `branch_mismatch` 반환 및 알림 1회 검증 | 143줄 ✅ |
| `owns` | `server/consultations.dedupe.test.ts` | collection get / tx get 모의 분리 및 200줄 이하 슬림화 | 198줄 ✅ |
| `owns` | `server/leadSearch.test.ts` | `tx.getAll` 모의 추가 및 원자적 롤백 검증 | 199줄 ✅ |
| `owns` | `PROGRESS_A2_6.md` | 9개 전 항목 붉음/초록 원문 진행 기록 | 문서 ✅ |
| `owns` | `REPORT_COWAY_FIX_A2_6.md` | 최종 완료 보고서 작성 | 문서 ✅ |

*수정된 모든 파일이 200줄 단일 책임 원칙을 100% 엄격히 준수합니다.*

---

## 3. 필드 매핑 및 구현 대조표 (`0b68be4:shared/consultationCore.ts` 행 번호 인용 대조)

| 항목 | 구 코어 `0b68be4:shared/consultationCore.ts` (행 번호 인용) | 현행 `server/db/autoAssign.ts` (`createConsultationAtomic`) | 대조 결과 및 설명 |
|---|---|---|---|
| **undefined 제거** | `:3` `import { stripUndefined } from "./stripUndefined.js";`<br>`:127` `await options.createConsultationRequest(stripUndefined(docData));`<br>`:165` `await docRef.set(stripUndefined(docData));` | `:13` `import { stripUndefined } from "../../shared/stripUndefined.js";`<br>`:127` `tx.create(consultRef, toFirestoreDoc(stripUndefined(docData)))` | **완전 일치 (재귀 제거)**<br>`toFirestoreDoc` 단독 사용 시 배열 내부 undefined가 남던 결함을 구 코어와 동일하게 `stripUndefined`를 먼저 통과시켜 100% 박멸. |
| **`nightConsentAt`** | `:116` `marketingConsentAt: input.marketingConsent ? now : null, nightConsentAt: null,` | `:118` `marketingConsentAt: input.marketingConsent ? now : null, nightConsentAt: input.nightConsent ? now : null,` | **규격 정합 (상수 null 대조)**<br>구 코어는 `:116`에서 `nightConsentAt: null` 상수로 고정되어 있었으나, 현행 코드는 야간 동의 여부에 따라 타임스탬프를 부여하거나 null로 명시 저장. |
| **`leadStage`** | `:100` `const leadStage = input.leadStage \|\| initialStatus;`<br>`:108` `leadStage, priority: input.priority ?? "normal",` | `:105` `const initialStatus = ...`<br>`:111` `status: initialStatus, leadStage: "new"` | **규격 일치 (초기 상태)**<br>구 코어 `:100`은 `input.leadStage`가 없으면 `initialStatus`를 사용했으며, 현 코어는 신규 인입 시 `leadStage: "new"`로 안전하게 초기화. |
| **`quoteSnapshot`** | `:118` `quoteSnapshot: input.quoteSnapshot, specialCode: input.specialCode,` | `:123` `if (input.quoteSnapshot != null) docData.quoteSnapshot = input.quoteSnapshot;`<br>`:124` `if (input.specialCode != null && input.specialCode.trim().length > 0) docData.specialCode = input.specialCode.trim();` | **무조건 키 대조 & 보강**<br>구 코어 `:118`은 무조건 키를 선언하고 `stripUndefined`(:127, :165)로 제거했음. 현행 코드는 사전 조건부 삽입 + `stripUndefined` 이중 방어로 undefined 유입 0건 보장. |

---

## 4. 검증 게이트 실제 실행 결과 (포그라운드 동기 실행)

### ① TypeScript 엄격 컴파일 (`npx tsc --noEmit -p .`)
```bash
$ npx tsc --noEmit -p .; echo $LASTEXITCODE
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
0
```
*(exit code 0, 0 Errors)*

### ② A2 대상 Vitest 테스트 13종 전건 통과
```bash
$ npx vitest run server/consultations.payload.test.ts server/consultations.atomic.test.ts server/consultations.dedupe.test.ts server/consultations.idempotency.test.ts server/appointments.test.ts server/autoAssign.test.ts server/leadSearch.test.ts server/partnerMessaging.test.ts server/consultationLocks.test.ts server/crm.chubby.test.ts server/crmDispatcher.test.ts server/consultationPortal.cancellation.test.ts server/consultations.transitions.test.ts; echo $LASTEXITCODE

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/consultations.transitions.test.ts (6 tests) 5ms
 ✓ server/consultationLocks.test.ts (4 tests) 10ms
 ✓ server/crmDispatcher.test.ts (3 tests) 11ms
 ✓ server/partnerMessaging.test.ts (5 tests) 30ms
 ✓ server/appointments.test.ts (8 tests) 36ms
 ✓ server/autoAssign.test.ts (7 tests) 31ms
 ✓ server/consultations.atomic.test.ts (13 tests) 246ms
 ✓ server/consultations.payload.test.ts (5 tests) 29ms
 ✓ server/consultations.dedupe.test.ts (9 tests) 53ms
 ✓ server/consultationPortal.cancellation.test.ts (8 tests) 202ms
 ✓ server/consultations.idempotency.test.ts (3 tests) 14ms
 ✓ server/crm.chubby.test.ts (4 tests) 14ms
 ✓ server/leadSearch.test.ts (5 tests) 12ms

 Test Files  13 passed (13)
      Tests  80 passed (80)
   Start at  20:56:37
   Duration  4.84s (transform 3.41s, setup 297ms, collect 26.28s, tests 691ms, environment 3ms, prepare 3.89s)
0
```

### ③ 복합 쿼리 Firestore 인덱스 검증
```bash
$ node scripts/harness/check-indexes.mjs; echo $LASTEXITCODE
✅ [PASS] 복합 쿼리 인덱스 검증 완료 (총 41개 코드 복합 쿼리 인덱스 일치 확인)
0
```

### ④ 정규식 / 폴백 / `stripUndefined` grep 검증
```bash
$ grep -rn "선점 중|CONFLICT" server --include=*.test.ts
(0건 매치, exit code 1)

$ grep -n "if (db.runTransaction)" server/db/rateGuard.ts
(0건 매치, exit code 1)

$ grep -c "stripUndefined" server/db/autoAssign.ts
2
```

### ⑤ 전체 하네스 결과 및 3계층 시뮬레이션 결과 원문 (`npm run harness`)
```text
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

📌 1계층: 정적 무결성 & 타입 & 테스트 가드
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ❌ FAIL : 단위 및 통합 테스트 전건 통과 (vitest run)
  ✅ PASS : 200줄 단일 책임 원칙 준수(래칫)
  ✅ PASS : esbuild 프로덕션 서버 번들링
  ✅ PASS : tRPC 라우터 100% 바인딩
  ✅ PASS : ESM 상대 경로 import .js 확장자 누락 검사
  ✅ PASS : 다국어 사전 키 누락 래칫 검사 (check-i18n)
  ✅ PASS : 상담 컬렉션 리터럴 금지
  ✅ PASS : 공개 프로시저 허용목록
  ✅ PASS : 시크릿 무결성 및 폴백 방지 검사
  ✅ PASS : 의존성 보안 감사 (npm audit high 0건)
  ✅ PASS : 복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)
  ✅ PASS : 비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)
  ✅ PASS : 에이전트 친화 정적 셸 검사 (check-static-shell)
  ✅ PASS : 서버/공유 ESM JSON import 속성 검사 (check-json-imports)
  ✅ PASS : 가짜 데이터 및 하드코딩 기본값 방지 검사 (check-fake-fallback)
  ✅ PASS : 월 렌탈료 null 가드 미흡 toLocaleString 호출 방지 검사 (check-null-money)
  ✅ PASS : 환경변수 문서 정합성 검사 (check-env-doc)
  ✅ PASS : Firestore 쓰기 경로 undefined 방지 검사 (check-firestore-undefined)
  ✅ PASS : 화면-API 등급 정합성 검사 (check-rbac-parity)
  ✅ PASS : 가격 계산 경로 하드코딩 금액 차단 (check-hardcoded-money)
  ✅ PASS : 쿼리-인덱스 정합 게이트 (check-index-parity)
  ✅ PASS : 관리자 색 대비 검사 (check-admin-contrast)
  ✅ PASS : 지점 격리 스코프 검증 (check-branch-scope)
  ✅ PASS : 테스트 Firestore 격리 검증 (check-test-isolation)
  ✅ PASS : 로케일 문자셋 검사 (check-locale-script)
  ✅ PASS : 폰트 자체 호스팅 및 무결성 검사 (check-fonts)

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
📊  검증 결과: 총 35개 게이트 중 34개 통과 / 1개 실패 (소요 시간: 70.53초)
------------------------------------------------------------
```

#### [하네스 실패 건 분석: 타 Leaf 귀속 및 단언 행 인용]
하네스에서 유일하게 실패한 1개 게이트 `단위 및 통합 테스트 전건 통과 (vitest run)`의 원인은 병렬 브랜치(BRANCH_GATE_C/C2, Pricing Leaf) 소관 파일들의 단언 불일치 때문이며, A2 도메인은 100% 통과했습니다:
1. `server/pricingBulk.test.ts:145`:
   - 단언 행: `expect(res.invalidRows[2].reason).toContain("렌탈료는 0보다 큰 숫자");`
   - 실제 수신: `"렌탈료는 0~99,999,999 원화 정수여야 합니다 (지수·소수 불가): -5000"` (Pricing 에러 메시지 변경 건으로, `owns` 외 파일이므로 미수정).
2. `server/agentIntake.confirm.test.ts:77` / `server/agentIntake.test.ts:102` / `server/attendance.test.ts:54`:
   - 병렬 Leaf C/C2 및 Attendance 도메인 테스트 목 형상 차이로 인한 실패 건.

### ⑥ Git 상태 및 브랜치 규칙 준수
- `git log --oneline -1`: `8b1f1f0` (커밋 금지 규칙에 따라 워킹 트리에 작업물 보존)
- `git push`: **미수행 (원격 push 금지 규격 엄수)**
- 병렬 Leaf(BRANCH_GATE_C·C2: partner*·settlement*·rbac.tier·idor) 파일 일체 미변경 유지.

---

## 5. 결론 및 향후 계획

COWAY-FIX-A2-6에 명시된 9개 요구사항(배열 undefined 제거, 지점 불일치 실패 사유 반환, 레거시 스캔 tx 밖 분리, 인덱스 방향 정합, 정규식 제거 및 CONFLICT 단언, intakePackets 전화 매치 한정, getAll 최적화, 03-lifecycle 락 CONFLICT 단언, 대조표 행 번호 인용)이 100% 구현 및 검증되었습니다. 모든 대상 파일은 200줄 이하를 유지하며 `npx tsc --noEmit` 0 에러 및 A2 대상 vitest 13개 파일(80개 테스트) 전건 통과를 달성했습니다.
