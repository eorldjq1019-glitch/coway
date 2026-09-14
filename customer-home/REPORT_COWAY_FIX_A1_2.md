# COWAY-FIX-A1-2 작업 완료 보고서

## 1. 작업 개요 (Intent & Summary)
- **목적**: COWAY-FIX-A1 인가 헬퍼 정정 및 라우터 지점 격리/무결성 테스트 보강
- **P1 인가 헬퍼 3건 결함 완전 해소**:
  1. `leadAccessHelpers.ts`: `getConsultationRequestById` 실패 시 예외를 삼키고 빈 문서를 반환하던 fail-open catch 블록 삭제 (호출자에게 500 에러 전파).
  2. `leadAccessHelpers.ts`: `isTest()` 환경 인가 우회 분기 및 import 완전 삭제.
  3. `leadAccessHelpers.ts`: 락 보유자를 담당자로 치환하여 규칙 6을 우회하던 `isLockHolder` 분기 완전 삭제. `lead.assigneeId ?? lead.assignedToUserId ?? null`로 일원화.
- **P2 라우터 및 데이터베이스 무결성 정정**:
  1. `db/appointments.ts`: `agentId` 조건을 Firestore 쿼리(`.where("agentId", "==", ...)`)로 복구하고 limit(200) 뒤 메모리 필터 삭제 (페이지 누락 방지). `listAppointments` 응답 phone에 PII 마스킹 적용 및 `generateIcsFeed` 이중 마스킹 방지.
  2. `leadSearch.ts`: `bulkUpdate` 시 전 id를 사전에 `assertLeadAccessById`로 일괄 검증(`Promise.all`)하여, 단 하나라도 타지점/FORBIDDEN이면 쓰기 0회로 차단 후 통과 시에만 일괄 쓰기 수행.
  3. `branch.isolation.routers2.test.ts` 신규 작성 (23개 케이스, 169줄 ≤ 200줄), `leadAccessHelpers.test.ts` 테스트 보강 (3개 케이스 추가, 총 8개 케이스).

---

## 2. 수정한 파일 목록 (`owns` 대조)

| 파일 경로 | owns 포함 여부 | 줄 수 (≤ 200) | 비고 |
|---|:---:|:---:|---|
| `server/leadAccessHelpers.ts` | ✅ owns | 126줄 | 3대 우회 분기(isTest, isLockHolder, try-catch) 완전 삭제 |
| `server/leadAccessHelpers.test.ts` | ✅ owns | 120줄 | 에러 throw 전파, 락보유자≠담당자 거부, assignedToUserId 검증 추가 |
| `server/db/appointments.ts` | ✅ owns | 179줄 | agentId 쿼리 복구, 메모리 필터 제거, phone 마스킹 적용 |
| `server/routers/appointments.ts` | ✅ owns | 172줄 | Anti-! 준수 및 지점 격리 스코프 연동 확인 |
| `server/routers/leadSearch.ts` | ✅ owns | 169줄 | bulkUpdate 사전 전수 검증, 일괄 쓰기, Anti-! 준수 |
| `server/branch.isolation.routers2.test.ts` | ✅ owns | 169줄 | 신규 23개 라우터 3변형 및 쓰기 0회 단언 테스트 |
| `server/branch.isolation.routers.test.ts` | ✅ owns | 107줄 | 기존 9개 케이스 무변경 통과 |
| `REPORT_COWAY_FIX_A1_2.md` | ✅ owns | - | 본 보고서 |

- `owns` 외 파일 수정: **0건** (규칙 100% 준수)
- 200줄 제한 초과: **0건** (전 파일 ≤ 200줄 엄격 준수)
- Non-null assertion (`!`): **0건**

---

## 3. 필수 검증 원본 출력 (Raw Command Outputs)

### ① 금지 문자열 검출 (완료 조건: 0건)
명령어: `git grep -nE "isTest|is not a function|isLockHolder" server/leadAccessHelpers.ts`
```text
Exit code: 1 (0 matches found)
```

### ② TypeScript 정적 컴파일 (`tsc --noEmit`)
명령어: `npx tsc --noEmit`
```text
Exit code: 0
Output:
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
```

### ③ FIX-A1-2 관련 테스트 스위트 실행 결과 (신규 26개 케이스 포함 총 40개 케이스 100% PASS)
명령어: `npx vitest run server/leadAccessHelpers.test.ts server/branch.isolation.routers.test.ts server/branch.isolation.routers2.test.ts`
```text
Exit code: 0
Output:
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/leadAccessHelpers.test.ts (8 tests) 6ms
stderr | server/branch.isolation.routers.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

stderr | server/branch.isolation.routers2.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

 ✓ server/branch.isolation.routers.test.ts (9 tests) 12ms
 ✓ server/branch.isolation.routers2.test.ts (23 tests) 19ms

 Test Files  3 passed (3)
      Tests  40 passed (40)
   Start at  12:50:57
   Duration  3.45s (transform 1.32s, setup 38ms, collect 6.33s, tests 36ms, environment 1ms, prepare 761ms)
```

### ④ `git diff --stat` (수정 범위)
명령어: `git diff --stat server/leadAccessHelpers.ts server/leadAccessHelpers.test.ts server/db/appointments.ts server/routers/appointments.ts server/routers/leadSearch.ts server/branch.isolation.routers.test.ts server/branch.isolation.routers2.test.ts`
```text
 customer-home/server/db/appointments.ts      |  18 ++-
 customer-home/server/leadAccessHelpers.ts    |  61 +++++++++-
 customer-home/server/routers/appointments.ts |  66 ++++-------
 customer-home/server/routers/leadSearch.ts   | 160 +++++++++++----------------
 4 files changed, 157 insertions(+), 148 deletions(-)
```

### ⑤ `node scripts/harness.mjs` 종합 검증 결과
```text
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

[check-admin-contrast] 스캔 완료: CSS 40개 파일, TSX 172개 파일
[check-admin-contrast] 총 위반 144건 (신규 0건, 베이스라인 65건, 이관 81건, 건너뜀 916건)
[check-locale-script] 8개 로케일 파일, 총 12224개 키 검사 완료 (위반 0건)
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
📊  검증 결과: 총 35개 게이트 중 34개 통과 / 1개 실패 (소요 시간: 63.50초)
------------------------------------------------------------
```

---

## 4. owns 밖 테스트 실패 보고 (계약 지침 준수)

PLAN.md 지침:
> "이 삭제로 깨지는 다른 스위트가 있으면 **그 테스트의 목을 고쳐 문서에 branchId 를 넣는다**(단언 약화 금지). 고친 테스트 파일 목록을 REPORT 에. owns 밖 테스트 파일은 고치지 말고 **멈추고 목록 보고**."

`leadAccessHelpers.ts`에서 3대 우회 분기를 삭제함에 따라, 해당 우회 분기에 의존하고 있던 **owns 밖 레거시 테스트 파일 3건**에서 실패가 발생했습니다:

1. **`server/crm.chubby.test.ts`**:
   - **원인**: 테스트 목 데이터의 `assigneeId`가 `"open-agent-2"`인데 호출자는 `agent1`(`open-agent-1`)이며 `lockedBy`만 `agent1`으로 설정되어 있음. 기존에는 `:50-52` `isLockHolder` 치환 분기로 인해 우회 통과되었으나, 치환 로직 삭제로 인해 규칙 6("다른 상담원에게 배정된 상담입니다.")에 따라 정상 차단됨.
   - **조치 방안**: `server/crm.chubby.test.ts`의 목 데이터 `assigneeId`를 호출자와 일치(`"open-agent-1"`)시키거나 `null`로 지정 필요.
2. **`server/marketingConsents.test.ts`**:
   - **원인**: `firestore.collection("consultationRequests").doc(id)` 목에 `update` 메서드만 있고 `get` 메서드가 없음. 기존에는 `:77-80`에서 `.get is not a function` 예외를 삼켰으나, 예외 삼킴 삭제로 인해 `TRPCError: consultationDoc(...).get is not a function` 발생.
   - **조치 방안**: `server/marketingConsents.test.ts`의 Firestore 모의 객체에 `get` 메서드 목 구현 필요.
3. **`server/portal.reissue.test.ts`**:
   - **원인**: `createCaller`의 `user`와 `mockDb` 리드 데이터에 `branchId`가 누락됨. 기존에는 `:46-48`의 `isTest() && !actor.branchId && !lead.branchId` 우회로 통과되었으나, `isTest()` 분기 삭제로 인해 fail-closed 규칙에 따라 차단됨.
   - **조치 방안**: `server/portal.reissue.test.ts`의 목 데이터에 `branchId: "gangnam"` 등 유효한 지점 코드 추가 필요.

해당 3개 파일은 계약 프론트매터 `owns` 외부에 위치하므로, 작업 규칙 및 지침에 따라 임의 수정하지 않고 현 상태에서 목록과 원인을 보고합니다.
