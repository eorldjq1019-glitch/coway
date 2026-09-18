---
intent: "관리자 전수 검증 Q5 — 화면 호출처가 없는 mutation 19건(expected.json integration)을 appRouter.createCaller 로 직접 호출해 에뮬레이터 Firestore 재조회로 단언하는 통합테스트. db 목 없음. 기본 하네스에서는 제외되고 lane.mjs --integration 으로만 실행"
risk: medium
owns_source: 'ls vitest.config.ts package.json server/admin.test.ts'
owns:
  - server/adminMutations.integration.test.ts
  - server/adminMutations.*.integration.test.ts
  - server/integration.setup.ts
  - vitest.integration.config.ts
  - vitest.config.ts
  - package.json
  - scripts/admin-qa/check-integration.mjs
  - _prod_batches/ADMIN_FULL_QA_20260918/facts-q5.json
  - _prod_batches/REPORT_Q5.md
verify: node scripts/admin-qa/lane.mjs --emulator 127.0.0.1:8080 --seed scripts/admin-qa/seed/export --integration --out _prod_batches/ADMIN_FULL_QA_20260918/facts-q5.json && npm run harness && node scripts/check-artifacts.mjs Q5
attempt: 1
prior_failure:
  - 정적 검수+목 테스트가 실제 필드명 불일치 3건을 연속으로 놓쳤다 — 이 배치는 목을 쓰지 않는 것이 목적이다
open:
  - none
---

# Q5: UI 없음 19건 통합테스트 (createCaller, 에뮬레이터 실왕복)

**먼저 읽어라**: `_prod_batches/ADMIN_FULL_QA_20260918/PLAN_MASTER.md` §0·F8·F9·§4-Q5, `expected.json`(`groups.integration` 19개 id — 수정 금지), `MUTATION_TIERS.md`(각 id 의 파일:행·권한 프로시저), 기존 `server/admin.test.ts:12-23,45-48`(토큰 목 + createCaller 방식), `vitest.setup.ts`(재사용 **금지** — 서비스계정을 지우고 coway-test 를 넣는다), Q2a 의 `scripts/admin-qa/lane.mjs`(`--integration` 훅이 `node scripts/admin-qa/check-integration.mjs` 를 spawn 하는 형태를 확인).

## 절대 규칙
- 포그라운드만. 에뮬레이터는 lane.mjs 만. 시작 시 하네스 금지, 마지막 1회. 셸 env 프리픽스·`bash -c`·백그라운드 금지.
- **db 목 금지**: `vi.mock("../db*")`·`vi.spyOn(adminDb, …)` 등 Firestore 헬퍼를 막는 목 0건. 허용: `firebaseToken.verifyFirebaseIdToken` 목(admin.test.ts:12 방식)만.
- 테스트 파일에서 `server/_core/firestore` 직접 import 금지(check-test-isolation). 재조회는 `firebase-admin/firestore` 의 `getFirestore()`(named app `"qa-integ"`, `settings({host, ssl:false})`).
- `vitest.config.ts` 는 **exclude 1줄만** 추가(`"**/*.integration.test.ts"`), `package.json` 은 `"test:integration"` 1줄만 추가(`--passWithNoTests` 금지). 소스(`server/routers/**`, `server/db/**`) 수정 금지 — 버그를 찾으면 테스트를 FAIL 로 두고 REPORT 에.
- 200줄 이하(파일 분할 허용), `!` 금지, 새 의존성 금지. 끝에 `git add <owns> && git commit -m "Q5: UI 없음 19건 통합테스트"`.

## 1. 설정
- `vitest.integration.config.ts`: `test.include: ["server/**/*.integration.test.ts"]`, `setupFiles: ["./server/integration.setup.ts"]`, `env: { FIREBASE_PROJECT_ID: "coway-2026", MFA_ENFORCE: "false" }`, `environment: "node"`, `testTimeout: 20000`.
- `package.json`: `"test:integration": "vitest run --config vitest.integration.config.ts"`.
- `server/integration.setup.ts`: `beforeAll` 에서 ① `process.env.FIRESTORE_EMULATOR_HOST` 가 `127.0.0.1:`/`localhost:` 로 시작하지 않으면 throw ② named app 으로 `_qa_lane/probe` write→read→delete 왕복이 5초 안에 성공하지 않으면 throw(F8: env 유무 가드는 죽은 코드) ③ `systemConfigs` 건수 > 0 아니면 throw("시드 없음").
- `scripts/admin-qa/check-integration.mjs`: `spawn(npm, ["run","test:integration","--","--reporter=json","--outputFile=<facts>"])`(env 상속) → JSON 결과에서 **`describe` 이름 집합 == expected.integration 19개**(완전 일치), `numPendingTests`/skipped 0, 실패 0, 그리고 `package.json` 의 `test:integration` 에 `passWithNoTests` 문자열 부재 grep. 하나라도 어긋나면 exit 1. `--selftest`: 가짜 JSON 3건(집합 누락/skip 1/실패 1) 이 FAIL 인지 assert.

## 2. 테스트 (19 describe, id 문자열 = expected 와 정확히 일치)
각 `describe("<router.procedure>")` 안에:
- **정상 케이스 1건**: 권한 프로시저에 맞는 계정으로 createCaller(`makeContext` + 토큰 목: user_id 는 Q1 시드의 해당 role 문서 openId — `seed/dump.json` 의 users 에서 읽는다) → 입력은 **시드 문서의 실제 필드값**(상상 값 금지, 필요하면 `dump.json` 에서 읽어 사용) → 실행 → `getFirestore()` 재조회로 **존재/부재/필드값 단언**(호출 응답만 보고 끝내지 않는다).
- **거부 케이스 1건**: 낮은 권한(agent 또는 pending) 으로 같은 호출 → `TRPCError` code 단언 + **부수효과 0회**: 실행 전후 대상 컬렉션 문서 수·대상 문서 `updatedAt` 동일.
- 대상이 필요한 mutation 은 테스트가 **자기 문서를 먼저 만든다**(시드 문서 삭제·변조 금지). 각 describe 는 독립(`beforeEach` 로 자기 문서 생성).
- 결정 B 대상 4건(`admin.forceLogout`, `partnerAdmin.revealBankAccount`, `partnerSettlement.confirmHq`, `appointments.create`)은 추가로 REPORT 에 `grep -rn "<procedure>" client/src` 출력 원문(0건 근거).
- `securityMfa.*` 는 expected.integration 에 없다(있으면 계약 오류 → `open`).

## 3. 완료 조건
- `lane.mjs --integration` exit 0 = check-integration 판정 통과(19/19, skip 0, fail 0). `npm run harness` 36/36(기본 하네스가 통합테스트를 **실행하지 않음**을 REPORT 에 vitest 파일 수로 증명: 306 → 306).
- 소스 버그를 찾아 정상 케이스가 FAIL 이면 그대로 FAIL 로 커밋하고 REPORT "발견 결함" 표(id | 기대 | 실제 | 파일:행).

## 4. REPORT_Q5.md
- verify 3단계 출력·exit. facts-q5 요약(describe 19 목록, pass/fail/skip). 결정 B 4건 grep 원문. 발견 결함 표. 하네스 전문(마지막 1회).
