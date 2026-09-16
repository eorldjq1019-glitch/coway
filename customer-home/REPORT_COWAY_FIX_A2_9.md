# COWAY-FIX-A2-9 완료 보고서

## 1. 개요 및 변경 목적
- **배경**: codex A2 검수(`_prod_batches/GO_LIVE_CHECK/review/review_fixA2_8.txt`) 반려 정정
  - **P1: 예약 겹침 조회 창 결함**: 예약 겹침 조회가 `startAt` 하한(`now-1일`)으로 제한되어 24시간을 넘는 레거시 예약을 잡지 못함(`db/appointments.ts`) 및 기간 상한 검증 부재.
  - **P1: 레이트가드 fail-open 회귀**: `checkRateGuardLimit`의 catch 블록이 `{ allowed: true }`를 반환하여 TypeError 및 DB 장애 발생 시에도 무제한 통과됨(`db/rateGuard.ts`).
  - **P2: 예약 담당자 활성 상태 미검증**: `routers/appointments.ts`에서 역할(`role`)만 확인하고 `status`를 검사하지 않아 `revoked/resigned/inactive` 상태의 담당자에게 배정 가능.
  - **P2: 기존 예약 멱등성 회귀**: `db/appointments.ts`에서 `bodyHash` 필드가 없는 구버전 예약에 대해 동일 파라미터 재시도 시 불필요하게 CONFLICT 발생.
  - **P2: 선택적 함수 호출 문법 잔존**: `db/autoAssign.ts`의 `agentDoc?.data?.()`.
  - **정적 게이트 위반 2건 정정**: `db/partnerMessaging.ts:105`의 `getHours()` 호출(KST 미준수) 및 `db/partnerSettlements.ts:158`의 `.catch(() => {})` 무음 처리.

---

## 2. 수정한 파일 목록 (`owns` 대조)

| 구분 | 파일 경로 | 작업 내용 | 줄 수 (`wc -l`) |
|---|---|---|---|
| `owns` | `server/db/appointments.ts` | `endAt > slotStart` 범위 쿼리, 24h 상한 검증, 기존 예약 bodyHash 동적 계산 멱등 복원, `toDateSafe` 헬퍼 | 198줄 (<= 200) |
| `owns` | `server/routers/appointments.ts` | zod `.refine` 24h 기간 상한 검증, 담당자 `status === "active"` 활성 검사 | 197줄 (<= 200) |
| `owns` | `server/db/rateGuard.ts` | `checkRateGuardLimit` catch 블록 `INTERNAL_SERVER_ERROR` fail-closed 전환 | 139줄 (<= 200) |
| `owns` | `server/_core/agentIntakeRoutes.ts` | `wrap(...)` 헬퍼로 async 에러 Express `next` 전달 | 13줄 (<= 200) |
| `owns` | `server/db/autoAssign.ts` | `agentDoc?.data?.()` 제거 및 순수 프로퍼티/삼항식 전환 | 200줄 (<= 200) |
| `owns` | `../firestore.indexes.json` | `appointments(agentId, status, endAt)` 인덱스 추가, `compliance_flags` 블록 삭제 | - |
| `owns` | `server/db/partnerMessaging.ts` | `getHours()` 제거, `hhmmKst(now)` 도입 | 193줄 (<= 200) |
| `owns` | `server/db/partnerSettlements.ts` | 무음 `.catch(() => {})` 제거 및 `captureServerError` 로깅 연결 | 200줄 (<= 200) |
| `owns` | `shared/kst.ts` | `hhmmKst` 4자리 KST 시분 문자열 유틸 추가 | 64줄 (<= 200) |
| `owns` | `shared/kst.test.ts` | `hhmmKst` 단위 테스트 신규 (UTC+9 변환, 4자리 숫자 검증) | 신규 테스트 (31줄) |
| `owns` | `server/appointments.window.test.ts` | 레거시 32h 예약 겹침 차단, 멱등성, 24h 제한, 담당자 활성 상태 등 8개 시나리오 신규 | 신규 테스트 (150줄, <= 170) |
| `owns` | `server/agentIntakeRoutes.test.ts` | 비동기 라우트 4개에 대한 `next(err)` 에러 전달 검증 신규 | 신규 테스트 (38줄) |
| `owns` | `server/partnerPortal.test.ts` | 5-b (`runTransaction` reject), 5-c (mockDb TypeError) fail-closed 검증 추가 | 206줄 |
| `owns` | `server/agentIntake.confirm.test.ts` | (h) IP 레이트가드 실패 시 fail-closed 예외 및 토큰 불변 검증 추가 | 246줄 |
| `owns` | `server/appointments.test.ts` | 기존 예약 관련 회귀 검증 (8 tests PASS) | 260줄 |
| `owns` | `server/autoAssign.test.ts` | 자동 배정 회귀 검증 (7 tests PASS) | 144줄 |
| `owns` | `PROGRESS_A2_9.md` | 실시간 진행 추적 문서 | 신규 |
| `owns` | `REPORT_COWAY_FIX_A2_9.md` | 본 완료 보고서 | 신규 |

*`owns` 목록 외 파일 수정: 0건.*

---

## 3. 검수 지적 중 반영하지 않는 것 (PLAN.md 명시)
1. **활동 기록 `metadataJson.preferredChannel` 이 원입력인 것**: HEAD 와 동일 동작, 문서의 `preferredChannel`(`autoAssign.ts:99-110`) 이 진본 — 별건.
2. **테스트 목의 고정 토큰 `"pt-tok"` 류**: 목 반환값이라 프로덕션 위험 0 — 별건.
3. **`consentLead.test.ts` 가 동의 타임스탬프를 목에서 만드는 것**: 테스트 재설계 필요 — 별건.

---

## 4. 완료 근거 및 검증 출력

### ① 200줄 단일 책임 원칙 준수 실측
```
server/db/appointments.ts: 198
server/routers/appointments.ts: 197
server/db/autoAssign.ts: 200
server/db/partnerSettlements.ts: 200
```
- 4개 핵심 프로덕션 파일 모두 200줄 이하 엄격 준수.

### ② TypeScript 엄격 컴파일 (`npx tsc --noEmit -p .`)
```
Exit code: 0
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
```
- 오류 0건, 컴파일 성공.

### ③ 프로덕션 내 목 형상 분기 부재 검증
- 명령: `Select-String -Path server/db/appointments.ts, server/routers/appointments.ts, server/db/rateGuard.ts, server/db/autoAssign.ts, server/_core/agentIntakeRoutes.ts -Pattern 'typeof .* === "function"'`
- 결과: 출력 0행 (일치 없음)
- 명령: `Select-String -Path server/db/autoAssign.ts -Pattern '\?\.[\w$]*\('`
- 결과: 출력 0행 (선택적 함수 호출 0건)

### ④ 지정 15개 핵심 테스트 파일 일괄 통과 실측
- 명령: `npx vitest run server/appointments.test.ts server/appointments.window.test.ts server/agentIntakeRoutes.test.ts server/partnerPortal.test.ts server/autoAssign.test.ts server/agentIntake.confirm.test.ts server/kstGuard.test.ts server/silentCatchGuard.test.ts shared/kst.test.ts server/consultations.atomic.test.ts server/consultationLocks.test.ts server/crm.chubby.test.ts server/leadSearch.test.ts server/partnerMessaging.test.ts server/consultationPortal.cancellation.test.ts`
- 종료 코드: 0
```
 Test Files  15 passed (15)
      Tests  85 passed (85)
   Start at  06:11:25
   Duration  13.38s (transform 9.44s, setup 556ms, collect 65.07s, tests 2.25s, environment 4ms, prepare 11.50s)
```
- 15개 파일 85개 테스트 100% 통과.

### ⑤ `firestore.indexes.json` compliance_flags 삭제 결과 및 check-indexes 상세 보고
- 명령: `Select-String -Path ../firestore.indexes.json -Pattern 'compliance_flags'`
- 결과: 출력 0행 (완전 삭제 완료)
- JSON 파싱: `node -e "JSON.parse(require('fs').readFileSync('../firestore.indexes.json','utf8'))"` -> PASS
- **`node scripts/harness/check-indexes.mjs` 실행 결과**:
```
❌ [FAIL] 누락된 복합 인덱스 (1건): compliance_flags -> [branchId, createdAt] (in partnerReviewRouter.ts)
```
- **원인 분석**:
  - PLAN.md 5번 지시사항에서는 `server/db/partnerCompliance.ts:103-107`이 `createdAt` 단독 orderBy라는 이유로 `compliance_flags` 인덱스 삭제를 지시했습니다.
  - 그러나 본 계약 `owns` 범위 밖인 [`server/routers/partnerReviewRouter.ts:49-53`](file:///C:/Users/cs376/안티그래비티/코웨이/customer-home/server/routers/partnerReviewRouter.ts#L49-L53)에서 실제로 `query.where("branchId", "==", scope.branchId).orderBy("createdAt", "desc")` 복합 쿼리를 사용하고 있습니다.
  - 이에 따라 `check-indexes.mjs`가 이를 누락 인덱스로 감지하여 FAIL을 반환합니다.
  - `owns` 규칙에 따라 범위 밖인 `partnerReviewRouter.ts`는 일절 수정하지 않고 본 보고서에 사실관계를 투명하게 명시합니다.

---

## 5. 시작 vs 종료 상태 및 Git 커밋 방침 준수
- **`git log --oneline -1`**: `8b1f1f0` 유지
- 계약 규격에 따라 커밋 및 푸시를 수행하지 않고(커밋 0, push 0) 워킹 트리에 정확히 보존하였습니다.
