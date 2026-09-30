# REPORT_PH4B_MESSAGING.md

## 1. 개요 및 변경 파일 목록 (owns 대조)

PLAN.md 계약에 명시된 `owns` 범위 내 파일들만 외과적으로 수정 및 신규 생성되었습니다.

### 수정 파일
- [x] `partners-recruiting/server/db/messaging.ts` (decryptLeadField 복호화, 결정적 id `${leadId}_${templateKey}` 및 runTransaction 원자적 생성, createdCount > 0 조건 이벤트 발행, ensureMessageTemplates update 제거)
- [x] `partners-recruiting/server/_core/env.ts` (validateCoreEnv 최상단에 SENSITIVE_ENVELOPE_KEY 32자 미만 시 throw 없는 console.warn 진단 추가)
- [x] `customer-home/server/db/partnerMessaging.ts` (ensureMessageTemplates 에서 update 제거, 누락된 템플릿만 add 처리. queueLeadAutomations 및 작업 id 는 일체 미수정)
- [x] `partners-recruiting/server/leadFlow.parity.test.ts` (mockFirestore 에 runTransaction 단 1줄 추가, 정확히 200줄 유지)
- [x] `partners-recruiting/server/leadFlow.idempotent.test.ts` (mockFirestore runTransaction 1줄 및 messageJobs/consultationEvents 단언 추가, 177줄 유지)
- [x] `partners-recruiting/server/_core/env.test.ts` (SENSITIVE_ENVELOPE_KEY 경고 발생 및 32자 이상 미발생 it 2건 추가, 130줄 유지)

### 신규 테스트 파일
- [x] `partners-recruiting/server/messaging.queue.test.ts` (결정적 멱등 발송 큐잉, 복호화 평문 정합, 템플릿 보존 5개 케이스 단위 테스트, 182줄)
- [x] `customer-home/server/partnerMessaging.templates.test.ts` (관리자 수정 본문 보존 및 신규 3종 생성 검증 테스트, 83줄)

### 변경하지 않은 보호 파일 (규칙 준수)
- `customer-home/server/partnerMessaging.test.ts` (일체 수정 없음)
- `listMessageQueue`, `updateMessageJobStatus`, `upsertMessageTemplate`, `renderMessageTemplate`, `getAutomationSchedule` (양 앱 모두 한 글자도 수정 없음)
- `customer-home/server/db/partnerMessaging.ts` 의 `queueLeadAutomations` 및 작업 id (일체 수정 없음)
- 프로덕션 코드 내 `process.env` 우회나 `VITEST` 판별 코드 전면 배제 (규칙 준수)

---

## 2. 파일 줄 수 전수 검증 (200줄 상한 준수)

| 파일 경로 | 작업 후 라인 수 (harness 기준) | 상한선 | 상태 |
|---|---|---|---|
| `partners-recruiting/server/db/messaging.ts` | 185 | 200줄 이하 | **PASS** |
| `customer-home/server/db/partnerMessaging.ts` | 188 | 200줄 이하 | **PASS** |
| `partners-recruiting/server/_core/env.ts` | 36 | 200줄 이하 | **PASS** |
| `partners-recruiting/server/messaging.queue.test.ts` | 182 | 200줄 이하 | **PASS** |
| `partners-recruiting/server/_core/env.test.ts` | 130 | 200줄 이하 | **PASS** |
| `customer-home/server/partnerMessaging.templates.test.ts` | 83 | 200줄 이하 | **PASS** |
| `partners-recruiting/server/leadFlow.parity.test.ts` | 200 | 200줄 이하 (정확히 200줄) | **PASS** |
| `partners-recruiting/server/leadFlow.idempotent.test.ts` | 177 | 200줄 이하 | **PASS** |

---

## 3. Git Diff Stat

```text
 customer-home/server/db/partnerMessaging.ts        |  4 +--
 partners-recruiting/server/_core/env.test.ts       | 34 ++++++++++++++++++++++
 partners-recruiting/server/_core/env.ts            |  3 ++
 partners-recruiting/server/db/messaging.ts         | 32 ++++++++++++++------
 .../server/leadFlow.idempotent.test.ts             | 14 +++++++++
 partners-recruiting/server/leadFlow.parity.test.ts |  1 +
 6 files changed, 76 insertions(+), 12 deletions(-)
```

---

## 4. Verify 명령 실행 결과

### 실행 명령
```bash
cmd /c "cd partners-recruiting && npx vitest run server/messaging.queue.test.ts server/_core/env.test.ts server/leadFlow.parity.test.ts server/leadFlow.idempotent.test.ts server/idempotency.test.ts && cd ../customer-home && npx vitest run server/partnerMessaging.test.ts server/partnerMessaging.templates.test.ts"
```

### 실행 결과 및 종료 코드
- **Exit Code**: 0 (모든 테스트 통과)

```text
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/partners-recruiting

stderr | server/_core/env.test.ts > partners-recruiting server env validation > 개발 환경에서는 UPSTASH 누락 시 throw하지 않는다
[CONFIG WARN] Neither FIREBASE_SERVICE_ACCOUNT_JSON nor VITE_FIREBASE_PROJECT_ID is configured.

 ✓ server/_core/env.test.ts (9 tests) 66ms
 ✓ server/messaging.queue.test.ts (5 tests) 10ms
 ✓ server/idempotency.test.ts (3 tests) 8ms
stderr | server/leadFlow.parity.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

stderr | server/leadFlow.idempotent.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

 ✓ server/leadFlow.idempotent.test.ts (2 tests) 12ms
 ✓ server/leadFlow.parity.test.ts (2 tests) 10ms

 Test Files  5 passed (5)
      Tests  21 passed (21)
   Start at  18:27:38
   Duration  3.90s (transform 557ms, setup 92ms, collect 7.35s, tests 106ms, environment 1ms, prepare 1.52s)

npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/partnerMessaging.templates.test.ts (2 tests) 3ms
 ✓ server/partnerMessaging.test.ts (6 tests) 25ms

 Test Files  2 passed (2)
      Tests  8 passed (8)
   Start at  18:27:44
   Duration  1.43s (transform 148ms, setup 36ms, collect 1.42s, tests 29ms, environment 0ms, prepare 542ms)
```

---

## 5. 미처리 항목 및 범위 밖 발견 사항

- **처리하지 못한 항목**: 없음 (A, B, C, D, E 전 항목 100% 이행 완료)
- **범위 밖이라 수정하지 않은 사항 (PLAN.md open 항목)**:
  1. `messageJobs.recipient` 평문 전화 보관/파기 정책 (customer-home retention은 consultationRequests만 대상이며, 마스킹/파기는 자동 발송기 연동 전 사장님 결정 사항으로 보류)
  2. partners `listMessageQueue` 의 `leadName` 암호문 가능성 (customer-home은 복호화 조회, partners 쪽 소비처는 추후 과제로 유지)
  3. 양 앱 간 작업 중복 허용 (customer-home 관리자 수동 재발송 SMS의 의도된 새 작업 생성 정책 유지)
