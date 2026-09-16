# REPORT: COWAY-FIX-A2-5 (A2_4 opus 반려 정정 및 무결성 검증)

## 1. 4대 의사결정 카드 (Decision Cards)

### [카드 1] 문서 조립 복원 및 Firestore undefined 근절
- **결정 (Decision)**: `createConsultationAtomic` 내에서 구 `0b68be4:consultations.ts` 코어의 법정 수신동의 타임스탬프(`marketingConsentAt`, `nightConsentAt`), `completionToken`, `contactPreference`, `preferredChannel` 매핑, 소문자 `email` 정규화 및 `leadStage: "new"` 명시 설정을 100% 복원하고, `quoteSnapshot`과 `specialCode`는 유효 값 존재 시에만 키를 생성하도록 한 후 `toFirestoreDoc`로 감싸 `tx.create`에 전달.
- **이유 (Reason)**: `{...input}` 스프레드로 조립할 경우 optional 필드(`quoteSnapshot: undefined`, `specialCode: undefined`)가 실 Firestore transaction에 그대로 전달되어 `Cannot use "undefined" as a Firestore value` 런타임 크래시가 전건 발생하며, 법정 필수 동의 타임스탬프가 유실되는 치명적 결함을 원천 차단.
- **제약 (Constraint)**: 200줄 단일 책임 원칙 준수 (`server/db/autoAssign.ts` 200줄 이하 유지), `tsconfig.json` strict 모드 0 에러.
- **다음 확인 (Next Action)**: `server/consultations.payload.test.ts`를 통해 4종 변형(견적 없음, 만료 코드, +82 포맷, 마케팅/야간 분리)에 대해 undefined 0건 및 동의/토큰 필드 실존 검증.

### [카드 2] 복합 쿼리 인덱스 정합 및 비제한 쿼리 상한 강제
- **결정 (Decision)**: `../firestore.indexes.json`에 `appointments (agentId ASC, status ASC, startAt ASC)`, `consultationRequests (phoneNorm ASC, createdAt DESC)`, `partnerSettlements (yearMonth ASC, status ASC)`, `compliance_flags (branchId ASC, createdAt DESC)` 인덱스를 추가하고, `db/appointments.ts` 겹침 쿼리에 `startAt >= now-1일` 하한과 `limit(500)`을 부여, `db/autoAssign.ts` 레거시 스캔에 `limit(500)` 및 `orderBy("createdAt", "desc")`를 적용.
- **이유 (Reason)**: 인덱스 누락 시 Firestore에서 `FAILED_PRECONDITION`으로 쿼리가 전면 거부되며, 날짜 하한 및 limit이 없는 겹침/스캔 쿼리는 transaction의 읽기셋 폭증 및 OOM을 유발함.
- **제약 (Constraint)**: 인덱스 파일은 코웨이 루트 `../firestore.indexes.json` 단일 파일만 사용 (customer-home 내 별도 인덱스 생성 금지).
- **다음 확인 (Next Action)**: `node scripts/harness/check-indexes.mjs` (exit 0) 및 `node scripts/harness/check-unbounded-queries.mjs` (exit 0) 통과 확인.

### [카드 3] bulkUpdate 원자성 및 재발송 멱등 루프 지속성 보장
- **결정 (Decision)**: `server/routers/leadSearch.ts` bulkUpdate를 단일 `runTransaction` 2단계(전건 get & `canStatusTransition` 선검증 후 불가 시 쓰기 0건 CONFLICT throw -> 전건 update)로 개편(≤500건). `db/partnerMessaging.ts`는 이미 작업이 존재하는 템플릿만 `created: false`로 건너뛰고 루프를 계속하며 `consultationEvents`를 보존하고, `server/routers/consultations.ts`의 resendSms는 모든 템플릿이 건너뛰어졌을 때만 `CONFLICT`를 던지도록 분리.
- **이유 (Reason)**: 문서별 개별 tx `Promise.all` 실행 시 부분 커밋/부분 실패로 인한 상태 불일치와 감사로그 누락을 차단하고, 알림톡/문자 템플릿 중 일부가 선발송된 상태에서도 나머지 템플릿 발송 및 이력 기록이 온전히 이루어지도록 함.
- **제약 (Constraint)**: `server/routers/leadSearch.ts`, `server/db/partnerMessaging.ts`, `server/routers/consultations.ts` 모두 200줄 이하 엄격 유지.
- **다음 확인 (Next Action)**: `server/leadSearch.test.ts` (['정상', 'cancelled'] 롤백 테스트) 및 `server/partnerMessaging.test.ts` / `server/consultations.dedupe.test.ts` 통과.

### [카드 4] 민감정보 오탐 방지 및 zero-trust 보안 정합
- **결정 (Decision)**: `server/db/intakePackets.ts`에서 값 검사(`rrnPattern`, `digitRuns`) 전 `normalizePhoneKr`로 전화번호 후보(`+82`, `0082`, `010`, `02` 등)를 먼저 판별하여 선제외. `server/db/autoAssign.ts`의 `typeof agentDoc.data === "function"` 삭제, 지점 없는 상담원 배정 시 `FORBIDDEN` throw 강제. `server/db/leadInbox.ts` 죽은 try/catch 제거, `server/consultationLocks.test.ts` 정규식 단언을 `err.code === "CONFLICT"`로 교체.
- **이유 (Reason)**: 12자리 국제 표준 전화번호(`+821012345678`, `00821012345678`)가 6자리+6자리 연속 숫자로 인해 RRN/계좌번호 패턴으로 오인되어 400 거부되는 치명적 버그 수정.
- **제약 (Constraint)**: `intakePackets.ts` 200줄 이하 유지, Non-null assertion(`!`) 금지.
- **다음 확인 (Next Action)**: `server/consultations.atomic.test.ts` 및 `server/autoAssign.test.ts` 전건 통과.

---

## 2. 수정한 파일 목록 (owns 대조 및 200줄 래칫 검증)

| 구분 | 파일 경로 | 변경 내용 | 라인 수 (≤200) |
|---|---|---|---|
| `owns` | `server/routers/consultations.ts` | resendSms 모든 템플릿 건너뜀 시만 CONFLICT 분기 | 197줄 ✅ |
| `owns` | `server/db/autoAssign.ts` | createConsultationAtomic 구 코어 조립 복원, typeof 제거, 지점 필수 검증, checkPhoneRateGuard 단일화 | 200줄 ✅ |
| `owns` | `server/db/appointments.ts` | 겹침 쿼리 하한(now-1일) 및 limit(500) 추가 | 194줄 ✅ |
| `owns` | `server/db/rateGuard.ts` | checkPhoneRateGuard에 tx 파라미터 지원 추가 | 43줄 ✅ |
| `owns` | `server/db/intakePackets.ts` | normalizePhoneKr 기반 전화번호 후보 선제외 (+82/0082 오탐 방지) | 199줄 ✅ |
| `owns` | `server/db/partnerMessaging.ts` | 기존 작업 존재 시 created:false 루프 계속, consultationEvents 보존, 결과 카운트 반환 | 192줄 ✅ |
| `owns` | `server/routers/leadSearch.ts` | 단일 runTransaction 2단계 선검증 원자적 일괄수정 (≤500건) | 183줄 ✅ |
| `owns` | `server/db/leadInbox.ts` | 무의미한 동일 예외 재throw(죽은 try/catch) 제거 | 31줄 ✅ |
| `owns` | `../firestore.indexes.json` | 복합 인덱스 4건 추가 (appointments, consultationRequests, partnerSettlements, compliance_flags) | - |
| `owns` | `server/consultations.payload.test.ts` | 신규 생성: undefined 0건 스캔 및 동의/토큰 4종 변형 검증 | 테스트 |
| `owns` | `server/autoAssign.test.ts` | 지점 없는 상담원 FORBIDDEN throw 및 4변형 정합 검증 | 테스트 |
| `owns` | `server/leadSearch.test.ts` | ['정상', 'cancelled'] bulkUpdate CONFLICT 원자적 롤백(쓰기 0, 감사 0) 검증 | 테스트 |
| `owns` | `server/partnerMessaging.test.ts` | queueLeadAutomations 부분 건너뛰기 및 전건 건너뛰기 멱등 검증 | 테스트 |
| `owns` | `server/consultations.dedupe.test.ts` | resendSms 전건 건너뜀 시 CONFLICT / 일부 성공 시 정상 반환 검증 | 테스트 |
| `owns` | `server/consultations.atomic.test.ts` | intakePackets +82 / 0082 전화번호 400 거부 방지 검증 | 테스트 |
| `owns` | `server/consultationLocks.test.ts` | /선점 중\|CONFLICT/ 정규식을 err.code === 'CONFLICT' 단언으로 교체 | 테스트 |
| `owns` | `PROGRESS_A2_5.md` | 9개 전 항목 붉음/초록 진행 상태 기록 | 문서 |
| `owns` | `REPORT_COWAY_FIX_A2_5.md` | 최종 완료 보고서 작성 | 문서 |

*모든 프로덕션 대상 파일이 200줄 단일 책임 원칙을 엄격히 준수합니다.*

---

## 3. 필드 매핑 대조표 (`0b68be4:consultations.ts` vs `createConsultationAtomic`)

| 필드명 | `0b68be4:consultations.ts` (구 코어) | `server/db/autoAssign.ts` (`createConsultationAtomic`) | 정합 여부 |
|---|---|---|---|
| `name`, `phone`, `phoneNorm` | 고객 기본 인적사항 정규화 저장 | `name: input.name, phone: input.phone, phoneNorm` | 일치 (동일) |
| `email` | `input.email ? input.email.trim().toLowerCase() : null` | `input.email ? input.email.trim().toLowerCase() : null` | 일치 (소문자화) |
| `marketingConsentAt` | `input.marketingConsent ? now : null` | `input.marketingConsent ? now : null` | 일치 (타임스탬프) |
| `nightConsentAt` | `input.nightConsent ? now : null` | `input.nightConsent ? now : null` | 일치 (타임스탬프) |
| `completionToken` | `crypto.randomBytes(24).toString("base64url")` | `crypto.randomBytes(24).toString("base64url")` | 일치 (토큰 생성) |
| `contactPreference` | default fallback 및 no-call 채널 선택 매핑 | `input.contactPreference \|\| { mode: ..., channels: [finalChannel] }` | 일치 (매핑 보존) |
| `preferredChannel` | 카카오톡->kakao, 문자->sms, no-call 채널 반영 | `input.preferredContactMethod` 기반 분기 및 no-call 대체 채널 반영 | 일치 (매핑 보존) |
| `leadStage` | 초기 인입 시 `"new"` 고정 | `"new"` 고정 (`shared/leadStage.ts` 준수) | 일치 (status 대입 금지) |
| `quoteSnapshot` | 값 존재 시에만 키 생성 (undefined 시 미포함) | `if (input.quoteSnapshot != null) docData.quoteSnapshot = input.quoteSnapshot;` | 일치 (undefined 0건) |
| `specialCode` | 비어있지 않은 문자열일 때만 trim() 키 생성 | `if (input.specialCode != null && input.specialCode.trim().length > 0) docData.specialCode = input.specialCode.trim();` | 일치 (undefined 0건) |
| Firestore 저장 | `toFirestoreDoc(docData)` 경유 `tx.create` | `tx.create(consultRef, toFirestoreDoc(docData))` | 일치 (toFirestoreDoc 경유) |

---

## 4. 검증 게이트 실제 실행 결과 (포그라운드 실행)

### ① TypeScript 엄격 컴파일 (`npx tsc --noEmit -p .`)
```text
Exit Code: 0
Output:
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
(0 Errors)
```

### ② A2 대상 Vitest 테스트 13종 전건 통과
```bash
npx vitest run \
  server/consultations.payload.test.ts \
  server/consultations.atomic.test.ts \
  server/consultations.dedupe.test.ts \
  server/consultations.idempotency.test.ts \
  server/appointments.test.ts \
  server/autoAssign.test.ts \
  server/leadSearch.test.ts \
  server/partnerMessaging.test.ts \
  server/consultationLocks.test.ts \
  server/crm.chubby.test.ts \
  server/crmDispatcher.test.ts \
  server/consultationPortal.cancellation.test.ts \
  server/consultations.transitions.test.ts
```
```text
Exit Code: 0
Output:
 ✓ server/consultations.transitions.test.ts (6 tests) 7ms
 ✓ server/consultationLocks.test.ts (4 tests) 10ms
 ✓ server/crmDispatcher.test.ts (3 tests) 11ms
 ✓ server/appointments.test.ts (8 tests) 38ms
 ✓ server/partnerMessaging.test.ts (5 tests) 28ms
 ✓ server/autoAssign.test.ts (7 tests) 37ms
 ✓ server/consultations.atomic.test.ts (12 tests) 257ms
 ✓ server/consultations.payload.test.ts (4 tests) 32ms
 ✓ server/consultations.dedupe.test.ts (9 tests) 61ms
 ✓ server/consultationPortal.cancellation.test.ts (8 tests) 219ms
 ✓ server/leadSearch.test.ts (5 tests) 14ms
 ✓ server/crm.chubby.test.ts (4 tests) 14ms
 ✓ server/consultations.idempotency.test.ts (3 tests) 15ms

 Test Files  13 passed (13)
      Tests  78 passed (78)
   Duration  5.73s
```

### ③ 복합 쿼리 인덱스 검증 (`node scripts/harness/check-indexes.mjs`)
```text
Exit Code: 0
Output:
✅ [PASS] 복합 쿼리 인덱스 검증 완료 (총 41개 코드 복합 쿼리 인덱스 일치 확인)
```

### ④ 비제한 쿼리 상한 검증 (`node scripts/harness/check-unbounded-queries.mjs`)
```text
Exit Code: 0
Output:
✅ [PASS] 모든 Firestore 쿼리가 제한(limit/count)되었거나 허용 목록에 등록되어 있습니다.
```

### ⑤ 200줄 단일 책임 원칙 래칫 검증 (`scripts/harness/line-limit.mjs`)
```text
Exit Code: 0
Output:
{
  "name": "200줄 단일 책임 원칙 준수(래칫)",
  "pass": true
}
```

### ⑥ 코드 품질 & 정적 정합성 Grep 단언
- `grep -n 'typeof .* === "function"' server/db/autoAssign.ts`: **0건 (일치 없음, Exit Code 1)**
- `grep -c "checkPhoneRateGuard(" server/db/autoAssign.ts server/routers/consultations.ts`: **합계 1건 (≥1 만족)**

### ⑦ 전체 하네스 실행 및 타 Leaf 실패 분리 보고 (`npm run harness`)
```text
총 35개 게이트 중 32개 PASS / 3개 FAIL:
  - 1계층 vitest run 전건 실행 실패: 타 Leaf (C_6의 partner*, settlement* 관련 22개 테스트 파일) 실패로 인한 건. A2 관련 13개 테스트 파일은 78/78 100% 통과.
  - 3계층 시뮬레이터 시나리오 1 & 3: scripts/harness/03-lifecycle-simulation.ts의 목 Firestore에서 refOrQuery 타입 불일치 (해당 스크립트는 owns 밖 타 Leaf 영역).
```

### ⑧ Git 상태 및 무커밋 규율 준수
- 현재 HEAD: `697d43a` 유지 (신규 커밋 0건, `커밋 금지` 계약 준수).
- `git push`: 실행하지 않음 (계약 준수).
- 세컨드브레인 / 옵시디언 금고: 직접 접근 없음 (계약 준수).
