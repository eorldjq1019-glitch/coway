# REPORT_PH4A_IDEMPOTENT.md

## 1. 개요 및 변경 파일 목록 (owns 대조)

PLAN.md 계약에 명시된 `owns` 범위 내 파일들만 수정 및 신규 생성되었습니다.

### 수정 파일
- [x] `customer-home/shared/consultationCore.ts` (공유 코어 Firestore 저장 경로 원자적 `docRef.create` 및 레이스 복구 적용)
- [x] `partners-recruiting/server/routers.ts` (`createLeadNewNotification` 직접 import, `isExisting` 시 `form_submitted` 추적 건너뛰기)
- [x] `partners-recruiting/server/leadFlow.parity.test.ts` (mock doc 내 단일 `create` 1줄 추가)
- [x] `partners-recruiting/server/idempotency.test.ts` (mock doc 내 단일 `create` 1줄 추가)

### 신규 파일
- [x] `partners-recruiting/server/db/leadNotification.ts` (`createLeadNewNotification` 멱등 생성, 32줄)
- [x] `customer-home/shared/consultationCore.firestore.test.ts` (공유 코어 Firestore 원자적 생성 5개 케이스 단위 테스트)
- [x] `partners-recruiting/server/leadNotification.test.ts` (운영자 알림 멱등 생성 4개 케이스 단위 테스트)
- [x] `partners-recruiting/server/leadFlow.idempotent.test.ts` (신청 흐름 멱등성 및 지점 스코프 E2E 테스트)

### 변경하지 않은 보호 파일 (규칙 준수)
- `partners-recruiting/server/db/core.ts` (수정 없음)
- `partners-recruiting/server/db/messaging.ts` (수정 없음)
- `partners-recruiting/server/db.ts` (수정 없음)

---

## 2. 파일 줄 수 전수 검증 (200줄 제한 및 예산 점검)

| 파일 경로 | 작업 전 (줄) | 작업 후 (줄) | 제한 / 예산 | 결과 |
|---|---|---|---|---|
| `customer-home/shared/consultationCore.ts` | 186 | 193 | 순증 12줄 이내, 최종 195줄 이하 | **PASS (+7줄, 193줄)** |
| `partners-recruiting/server/routers.ts` | 162 | 159 | 최종 200줄 이하 | **PASS (-3줄, 159줄)** |
| `partners-recruiting/server/db/leadNotification.ts` | - | 32 | 60줄 이하 | **PASS (32줄)** |
| `customer-home/shared/consultationCore.firestore.test.ts` | - | 136 | 200줄 이하 | **PASS (136줄)** |
| `partners-recruiting/server/leadNotification.test.ts` | - | 99 | 200줄 이하 | **PASS (99줄)** |
| `partners-recruiting/server/leadFlow.idempotent.test.ts` | - | 163 | 200줄 이하 | **PASS (163줄)** |
| `partners-recruiting/server/leadFlow.parity.test.ts` | 198 | 199 | 단 1줄 추가, 200줄 이하 | **PASS (199줄)** |
| `partners-recruiting/server/idempotency.test.ts` | 171 | 172 | 단 1줄 추가, 200줄 이하 | **PASS (172줄)** |

---

## 3. 검증 명령 실행 결과 (verify)

### 실행 명령
```bash
cd customer-home && npx vitest run shared/consultationCore.test.ts shared/consultationCore.firestore.test.ts && cd ../partners-recruiting && npx vitest run server/leadNotification.test.ts server/leadFlow.parity.test.ts server/leadFlow.idempotent.test.ts server/idempotency.test.ts
```

### 실제 출력 원문
```text
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ shared/consultationCore.test.ts (3 tests) 5ms
 ✓ shared/consultationCore.firestore.test.ts (5 tests) 6ms

 Test Files  2 passed (2)
      Tests  8 passed (8)
   Start at  18:10:04
   Duration  736ms (transform 82ms, setup 36ms, collect 154ms, tests 11ms, environment 0ms, prepare 470ms)

npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/partners-recruiting

 ✓ server/leadNotification.test.ts (4 tests) 6ms
 ✓ server/idempotency.test.ts (3 tests) 8ms
stderr | server/leadFlow.parity.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

stderr | server/leadFlow.idempotent.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

 ✓ server/leadFlow.idempotent.test.ts (2 tests) 13ms
 ✓ server/leadFlow.parity.test.ts (2 tests) 15ms

 Test Files  4 passed (4)
      Tests  11 passed (11)
   Start at  18:10:07
   Duration  3.97s (transform 490ms, setup 71ms, collect 7.28s, tests 41ms, environment 1ms, prepare 1.16s)
```

**종료 코드**: `0` (모든 테스트 통과)

---

## 4. 필수 규정 준수 확인

1. **단일 라인 추가 원칙 준수**:
   - `leadFlow.parity.test.ts` 와 `idempotency.test.ts` 에는 계획서에 명시된 단일 `create` 메서드 1줄 외에 어떠한 코드도 수정/추가되지 않았음을 `git diff`로 상호 검증 완료.
2. **신규 테스트 격리**:
   - 신규 멱등성 및 지점 스코프 테스트는 각각 신규 파일 `leadNotification.test.ts` 및 `leadFlow.idempotent.test.ts` 에 독립 격리 작성.
3. **무결성 및 금지 규칙**:
   - 프로덕션 코드에 `process.env` 또는 `VITEST` 우회 검사 없음 (검사 스크립트 PASS).
   - Non-null assertion (`!`) 사용 금지 엄격 준수.
   - 기존 테스트 단언 약화 또는 삭제 0건.

---

## 5. 알림 지점 스코프 한계 고지 (PLAN.md 섹션 42 준수)

1. **지점 미배정 계정 노출**:
   - 운영자 알림 조회 필터(`listNotificationsForOperator`)는 `actor.branchId` 가 존재하는 계정에 대해서만 지점 일치 여부를 검사하므로, 지점이 아직 배정되지 않은 운영자 계정은 전 지점 알림을 계속 보게 됩니다.
2. **순환 배정(Round-Robin)의 지점 무관성**:
   - 현재 `partners-recruiting` 의 라운드로빈 배정(`db/core.ts`의 `getRoundRobinAssignee`)은 지점과 무관하게 전체 상담원 풀에서 배정합니다. 따라서 리드가 다른 지점 상담원에게 배정되면 해당 상담원은 리드 알림을 보지 못할 수 있습니다(지점 일치 배정은 차기 배치에서 처리).
3. **첫 저장 시점 지점 고정**:
   - 알림 문서의 `branchId` 는 최초 `docRef.create` 시점의 추천 코드 조회 결과로 고정됩니다. 이후 재시도 요청은 `ALREADY_EXISTS` 로 처리되어 기존 문서를 덮어쓰지 않으므로, 최초 인입 시 추천 코드 조회가 실패(fail-open)하여 `branchId: null` 로 생성된 경우 이후에도 지점 없이 유지됩니다.
