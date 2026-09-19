---
intent: "관리자 전수 검증 Q6 — 관리자 QA 주행을 하네스 게이트로 편입한다. 평시 하네스는 facts-full.json 의 신선도(7일)·expected 집합 일치를 검사하고, --full 은 lane.mjs 로 전 그룹을 실주행한다. README 로 절차를 남긴다"
risk: medium
owns_source: 'ls scripts/harness.mjs scripts/admin-qa/run-inside.mjs scripts/admin-qa/check-integration.mjs'
owns:
  - scripts/check-admin-qa.mjs
  - scripts/check-admin-qa.test.mjs
  - scripts/harness.mjs
  - scripts/admin-qa/README.md
  - scripts/admin-qa/run-inside.mjs
  - scripts/admin-qa/check-integration.mjs
  - _prod_batches/ADMIN_FULL_QA_20260918/facts-full.json
  - _prod_batches/ADMIN_FULL_QA_20260918/facts-full.integration.json
  - _prod_batches/REPORT_Q6.md
verify: node --check scripts/check-admin-qa.mjs && node scripts/check-admin-qa.mjs --selftest && node scripts/admin-qa/lane.mjs --emulator 127.0.0.1:8080 --seed scripts/admin-qa/seed/export --scenarios routes-all,write-safe,destructive,external --integration --out _prod_batches/ADMIN_FULL_QA_20260918/facts-full.json && node scripts/check-admin-qa.mjs --full && npm run harness && node scripts/check-artifacts.mjs Q6
attempt: 1
prior_failure:
  - 실행되지 않는 게이트는 거짓 안심이다 — skip 으로 통과시키는 게이트를 만들지 마라
  - (클로드 사전 확인) `run-inside.mjs` 가 `--integration` 일 때 `check-integration.mjs` 를 spawn 하고, check-integration 은 vitest JSON 을 **같은 `--out` 경로에 덮어쓴다**(Q5 실측: facts-q5.json 이 vitest JSON 으로 바뀜). 전 그룹 + integration 을 한 facts 로 합치려면 **§0-1** 이 필요하다(owns 에 두 파일 추가함).
  - judge 는 routes 31 을 항상 요구한다 → 전 그룹 주행 명령에 `routes-all` 이 반드시 포함돼야 한다(README 에 명시).
  - agy 는 이 주에 verify 를 한 번도 끝까지 안 돌렸다 — 클로드가 돌린다. 코드만 정확히.
open:
  - none
---

# Q6: 하네스 게이트 편입 + README

**먼저 읽어라**: `PLAN_MASTER.md` §0·F8·F19·§4-Q6, `scripts/harness.mjs:21-26,114-120`(게이트 import·push 형태), `scripts/check-home-contrast.mjs`(게이트 반환 객체 형태 `{name, pass, ...}` 를 그대로 따른다), `scripts/admin-qa/lane.mjs`, `scripts/admin-qa/assert.mjs`(`judge`), `expected.json`.

## 절대 규칙
- 포그라운드만. 레인은 lane.mjs 만. **시드된 레인이 살아 있는 동안 `npm run harness` 금지**(F8: 1607개 테스트가 8080 을 향한다) — verify 순서대로 lane 이 끝나고 8080 이 닫힌 뒤에 하네스. 셸 env 프리픽스·`bash -c`·백그라운드 금지.
- `harness.mjs` 수정은 **정확히 2줄**: `import { checkAdminQaGate } from "./check-admin-qa.mjs";`(26행 뒤) 와 `const adminQaGate = await checkAdminQaGate(baseDir);` + `tier1.gates.push(...)` 에 `adminQaGate` 추가(120행). 다른 게이트 변경 금지.
- skip 으로 통과하는 경로 금지. firebase CLI 부재·facts 부재·오래됨·집합 불일치 전부 **FAIL**. 200줄 이하, 새 의존성 금지. 끝에 `git add <owns> && git commit -m "Q6: 관리자 QA 하네스 게이트 + README"`.

## 0-1. `run-inside.mjs` / `check-integration.mjs` — integration 결과를 facts 에 합친다 (이 두 파일은 이것만 수정)
- `check-integration.mjs`: vitest JSON 출력 경로를 `--out` 이 아니라 **`<out 경로>.integration.json`**(예 `facts-full.integration.json`) 으로. 판정(18/18·skip 0·fail 0) 로직은 그대로. 판정 결과 요약 `{ total, pass, fail, skipped, describes:[...] }` 를 stdout 마지막 줄에 `[check-integration] SUMMARY {json}` 으로 출력.
- `run-inside.mjs`: `--integration` 일 때 check-integration 의 stdout 에서 `SUMMARY` 줄을 파싱해 `facts.integration = {total, pass, fail, skipped}` 로 넣고 facts 를 **다시 저장**(drive facts 가 덮어쓰이지 않게 순서: drive facts 저장 → check-integration 실행 → facts 에 integration 병합 → 재저장). integration 판정 실패면 exitCode 1 유지.
- `--integration` 만 단독일 때(scenarios 없음)도 같은 구조.

## 1. `scripts/check-admin-qa.mjs`
- `export async function checkAdminQaGate(baseDir, { full = false } = {})` → `{ name: "관리자 QA 실주행 게이트 (check-admin-qa)", pass, details }`.
- **평시**(`full=false`): `_prod_batches/ADMIN_FULL_QA_20260918/facts-full.json` 읽기 → ① 존재 ② `lane.nonce` 존재 ③ 파일 mtime 또는 `lane.startedAt` 이 **7일 이내** ④ `judge(facts, expected, ["write-safe","destructive","external"])` 통과 + `routes.total === 31 && routes.fail === 0` ⑤ `integration` 결과(facts-full 에 lane.mjs --integration 이 합쳐 넣는 `integration: {total, pass, fail, skipped}`)가 19/19/0/0. 하나라도 아니면 FAIL, details 에 "`node scripts/admin-qa/lane.mjs --emulator 127.0.0.1:8080 --seed scripts/admin-qa/seed/export --scenarios routes-all,write-safe,destructive,external --integration --out …/facts-full.json` 로 갱신" 안내.
- **`--full`**(CLI): `firebase --version` 실패 → FAIL. `lane.mjs` 를 위 인자로 spawn(argv 배열, env 상속, stdio inherit) → 끝나면 평시 판정 실행. exit = pass ? 0 : 1.
- `--selftest`: 판정 함수 `judgeGate(facts, now)` 를 순수 함수로 두고 3건 assert — 8일 지난 facts → FAIL, write-safe id 1개 누락 → FAIL, integration skipped 1 → FAIL. `check-admin-qa.test.mjs` 는 같은 3건 + "정상 facts → PASS" 1건을 vitest 로.
- lane.mjs 가 `--integration` 결과를 facts 에 합치지 않는다면(Q2a 구현 확인) `lane.mjs` 는 owns 밖이므로 **`open` 보고** — 임의로 고치지 않는다.

## 2. `scripts/admin-qa/README.md`
레인 기동 1줄, 시드 갱신(Q1 verify 명령 원문), 시나리오 추가 규약(① expected.json 에 id 추가는 클로드 승인 ② 시나리오 파일 ③ selectors.mjs), 프로덕션 A1 절차(체크리스트 + prod-cleanup), 하이브리드 레인 경고(Auth 는 프로덕션), 평시/`--full` 게이트 동작과 7일 신선도, `--full` 실측 시간 표(아래).

## 3. 실측
- verify 의 lane 전 그룹 주행을 **3회** 돌려 단계별(routes / write-safe / destructive / external / integration) 소요를 REPORT 표로. 5분 가정은 폐기하고 README 에 실측 p95 기록.

## 4. 깨뜨려서 확인
- facts-full.json 복사본에서 write-safe id 하나를 지운 임시 파일로 `checkAdminQaGate` 가 FAIL 을 내는 출력 원문을 REPORT 에 붙이고 원복. 임시 파일은 커밋하지 않는다.

## 5. REPORT_Q6.md
- verify 7단계 출력·exit. 하네스 게이트 수 36 → 37 원문. 실측 3회 표. 깨뜨리기 출력. 하네스 전문(마지막 1회, 37/37).
