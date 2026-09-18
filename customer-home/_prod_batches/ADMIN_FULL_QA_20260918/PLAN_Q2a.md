---
intent: "관리자 전수 검증 Q2a — 단일 포그라운드 레인 러너(lane.mjs: 에뮬레이터 exec → dev 서버 자식 → 주행 → 회수), 레인 가드(양성 식별 후 쓰기), Playwright 주행기(pageerror 리스너 newPage 직후, 시나리오 로더, expected.json 집합 일치 판정), /admin 31 라우트 조회 시나리오, health 의 캡처 host 표식"
risk: medium
owns_source: 'ls server/_core/firestore.ts server/_core/health.ts server/_core/env.ts server/health.test.ts ../docs/ENV_VARIABLES.md'
owns:
  - scripts/admin-qa/lane.mjs
  - scripts/admin-qa/run-inside.mjs
  - scripts/admin-qa/lane-guard.mjs
  - scripts/admin-qa/auth.mjs
  - scripts/admin-qa/drive.mjs
  - scripts/admin-qa/assert.mjs
  - scripts/admin-qa/selectors.mjs
  - scripts/admin-qa/scenarios/routes-all.mjs
  - server/_core/firestore.ts
  - server/_core/health.ts
  - server/_core/env.ts
  - server/health.test.ts
  - ../docs/ENV_VARIABLES.md
  - _prod_batches/ADMIN_FULL_QA_20260918/facts-q2a.json
  - _prod_batches/ADMIN_FULL_QA_20260918/shots/**
  - _prod_batches/REPORT_Q2a.md
verify: node --check scripts/admin-qa/lane.mjs && node scripts/admin-qa/lane.mjs --selftest && node scripts/admin-qa/lane.mjs --emulator 127.0.0.1:8080 --seed none --scenarios routes-all --out _prod_batches/ADMIN_FULL_QA_20260918/facts-q2a.json && npm run harness && node scripts/check-artifacts.mjs Q2a
attempt: 2
prior_failure:
  - 1차(21분): 파일 8개는 만들었으나 routes-all 이 /admin/visitors 에서 `waitUntil:"networkidle"` 로 영원히 대기해 24/31 장에서 40분 타임아웃. facts·REPORT·커밋 없음. 이번엔 **기존 파일을 지우지 말고 이어서** 마무리하라 — networkidle 금지(아래 §6 수정), 라우트당 하드 타임아웃 40초
  - 1차에서 `__qa_lane__` 은 Firestore 예약 이름(`__…__`)이라 쓸 수 없음을 발견 → `_qa_lane` 컬렉션으로 확정(계약 §2 의 `__qa_lane__` 문구는 `_qa_lane` 으로 읽어라)
  - _tools/ops/admin-qa-drive.mjs:119 가 pageerror 리스너를 모든 네비게이션 뒤에 달아 pageErrors 가 항상 [] 였다
  - agy 가 서버·하네스를 백그라운드로 띄우고 조용히 무작업 종료한 적 3회
open:
  - none
---

# Q2a: 레인 러너·가드·주행기·31 라우트·health 표식

**먼저 읽어라**: `_prod_batches/ADMIN_FULL_QA_20260918/PLAN_MASTER.md` §0·§1(F1~F6, F10, F11, F13, F14, F18)·§3·§4-Q2a, 그리고 `expected.json`(수정 금지). 기존 로그인 구현 `C:/Users/cs376/안티그래비티/_tools/ops/admin-qa-drive.mjs` 를 읽고 이식한다(그 파일은 수정 금지).

## 절대 규칙
- 포그라운드만. 에뮬레이터·dev 서버는 **lane.mjs 만** 띄우고 회수한다. 시작 시 하네스 금지, 마지막 1회. 셸 env 프리픽스·`bash -c`·백그라운드 금지. firebase CLI 는 cwd=`C:/Users/cs376/안티그래비티/코웨이`, Windows 는 `firebase.cmd` 이므로 `shell:true` 로 spawn 하되 내부 명령은 **한 줄 `node …`** 만.
- 프로덕션 Firestore 쓰기 0. **§3 가드 순서 위반 금지**: 양성 식별(host 접두어 → `GET http://<host>/` 본문 `Ok` → health `checks.firestoreEmulator === host`) **전에는 어떤 Firestore 쓰기도 없다.**
- 비밀번호·TOTP·MFA 시크릿 금지. QA 계정 커스텀 토큰 로그인만. 시크릿 출력 금지.
- `server/**` 에서 `process.env` 직접 참조 금지(`env.ts` 주입). `data-testid` 소스 추가 금지 — `selectors.mjs` 에 등록. 200줄 이하, `!` 금지, 새 의존성 금지.
- playwright 는 `require.resolve("playwright")` 실패 시 `git rev-parse --git-common-dir` 의 부모 디렉터리 `/node_modules/playwright` 로 폴백(createRequire). 둘 다 실패면 경로를 찍고 exit 1.
- 끝에 `git add <owns> && git commit -m "Q2a: 레인 러너·가드·주행기·31 라우트·health 표식"`.

## 1. 서버 (health 표식, F10)
- `env.ts`: `firestoreEmulatorHost: process.env.FIRESTORE_EMULATOR_HOST ?? ""` 추가(기존 패턴 그대로).
- `firestore.ts`: Firestore 인스턴스 생성 **직전**에 `export const firestoreEmulatorHost: string | null = ENV.firestoreEmulatorHost || null;` 캡처(모듈 로드 시 1회 고정).
- `health.ts` verbose `checks.firestoreEmulator`: 캡처 host 문자열 또는 `null`. 추가로 host 가 있으면 `GET http://<host>/` 본문이 `Ok` 인지 2초 타임아웃으로 확인해 `checks.firestoreEmulatorProbe: "ok" | "fail" | null`. 200줄 이하 유지.
- `server/health.test.ts` 에 2케이스 추가: 캡처 host 있음(`firestoreEmulator === "127.0.0.1:8080"`) / 없음(`null`). 전역 `process.env` 오염 없이 — 기존 테스트가 env 를 주입하는 방식을 따른다(파일을 먼저 읽어라).
- `../docs/ENV_VARIABLES.md` 에 행 추가(MFA_ENFORCE 행 바로 위, 같은 열 형식): `` | `FIRESTORE_EMULATOR_HOST` | customer | 선택 | 로컬 Firestore 에뮬레이터 주소 (관리자 QA 레인 전용, 예: 127.0.0.1:8080). Firestore 트래픽만 에뮬레이터로 감 — Auth·R2·Supabase는 실서비스 | 프로덕션 Firestore 사용 | customer-home/server/_core/env.ts:<행> | ``. check-env-doc 게이트가 코드↔문서 양방향 대조하므로 env.ts 추가와 **같은 커밋**이어야 한다.

## 2. `scripts/admin-qa/lane-guard.mjs`
`export async function assertEmulatorLane({ host, base, healthToken })`: ① host 접두어 검사 ② `GET http://<host>/` 200 + 본문 `Ok` ③ `GET <base>/api/health?verbose=1`(헤더 `x-health-token`) 의 `checks.firestoreEmulator === host` 이고 `checks.firestoreEmulatorProbe === "ok"` ④ base 가 `http://localhost:`/`http://127.0.0.1:` ⑤ 그 뒤에만 named app(`initializeApp({projectId:"coway-2026"},"qa-lane")` + `settings({host, ssl:false})`)으로 `__qa_lane__/marker` 에 `{startedAt, nonce}` 쓰기 → `{ nonce, db }` 반환. 실패는 `process.exit(2)`. `--selftest`: 가짜 host `10.0.0.1:8080` 로 exit 2 경로가 throw 하는지 assert.

## 3. `scripts/admin-qa/lane.mjs` (단일 포그라운드 명령)
- 인자: `--emulator <host>`(필수) `--seed <export dir | none>` `--scenarios a,b` `--integration`(자리만: 있으면 run-inside 가 `node scripts/admin-qa/check-integration.mjs` 를 spawn 하고 그 exit 를 합산 — 파일이 없으면 "Q5 미구현" 으로 exit 1) `--out <facts>` `--selftest`.
- 흐름: `GET http://<host>/` 가 `Ok` 면 **attach**(에뮬레이터 기동 없이 `run-inside.mjs` 를 직접 spawn, env 에 `FIRESTORE_EMULATOR_HOST` 주입). 아니면 `firebase emulators:exec --only firestore --project coway-2026 [--import <seed 절대경로>] "node <run-inside 절대경로> <같은 인자>"` 를 cwd=코웨이 루트로 spawn. **`--export-on-exit` 금지.**
- 회수: 자식 종료 후 `taskkill /PID <pid> /T /F`(spawn, argv 배열), 포트 `[3002, 3012, 8080]` 리스너가 닫힐 때까지 최대 15초 폴링(`netstat -ano` 파싱). attach 모드에서는 8080 은 건드리지 않는다. 남으면 exit 1.
- 타임아웃 상수 `STAGE_TIMEOUT_MS = { "routes-all": 6*60e3, "write-safe": 20*60e3, destructive: 20*60e3, external: 6*60e3, integration: 5*60e3 }`. 초과 시 트리 종료 + exit 1.
- exit: run-inside 의 exit code.

## 4. `scripts/admin-qa/run-inside.mjs` (emulators:exec 의 자식)
- `selectedPort` = `[3002, 3012]` 중 첫 빈 포트. dev 서버 `spawn("npm", ["run","dev"], { cwd: customer-home, shell: true(Windows npm.cmd), env: { ...process.env, PORT: String(selectedPort), MFA_ENFORCE: "false", FIREBASE_PROJECT_ID: "coway-2026", SUPABASE_URL: "", SUPABASE_SERVICE_ROLE_KEY: "", R2_ACCOUNT_ID: "", R2_ACCESS_KEY_ID: "", R2_SECRET_ACCESS_KEY: "", UPSTASH_REDIS_REST_URL: "", UPSTASH_REDIS_REST_TOKEN: "", ...(seed === "none" ? { OWNER_OPEN_ID: <.env GO_LIVE_CHECK_UID> } : {}) } })`. `--seed` 가 있으면 **OWNER_OPEN_ID 를 넣지 않는다**(F6).
- health 대기 최대 60초(`/api/health` 200). → `assertEmulatorLane` → `drive.mjs` 의 `runScenarios({ base:`http://localhost:${selectedPort}`, scenarios, adminDb, out })` → facts 에 `lane:{ emulator: host, port: selectedPort, nonce }` → dev 트리 종료(`taskkill /PID /T /F`) → exit = 판정.

## 5. `scripts/admin-qa/auth.mjs` / `drive.mjs` / `assert.mjs` / `selectors.mjs`
- `auth.mjs`: admin-qa-drive.mjs 의 로그인(커스텀 토큰 → REST signInWithCustomToken → IndexedDB `firebase:authUser:${apiKey}:[DEFAULT]` 주입)을 `login(page, base)` / `relogin(page, base)` 로 이식. API 키는 `.env.local` 의 `VITE_FIREBASE_API_KEY`(값 출력 금지).
- `drive.mjs`: `newPage()` **직후** `page.on("pageerror")`·`page.on("console", m => m.type()==="error")` 등록. `--scenarios` 이름마다 `scenarios/<name>.mjs` 또는 `scenarios/<name>-*.mjs` 글롭을 동적 import. 시나리오 인터페이스: `export default [{ id, page, expectHeading?, run: async ({page, adminDb, relogin, base}) => ({ ui, doc:{collection,id,field,expected} }) }]`. `expected.json.sessionLast` 에 있는 id 는 배열 끝으로 정렬하고 실행 후 `relogin`.
- `assert.mjs`: `doc` 재조회(`field === expected`, 중첩 경로 `a.b` 지원, `expected === "__absent__"` 이면 문서 부재). facts 스키마: `{ lane, routes:{[path]:{heading, expectHeading, pageErrors, consoleErrors, screenshot, pass}}, scenarios:{[id]:{pass, ui, doc:{…,actual}, skipped?}}, summary:{ routes:{total,fail}, scenarios:{total,pass,fail,skipped} } }`. **판정**(`judge(facts, expected, groups)`): scenarios 키 집합 == expected 의 해당 그룹 합집합(완전 일치, 초과·누락 모두 FAIL), `skipped` 는 `expected.allowedSkips` 에 있는 id 만, `fail === 0`; routes 는 `routes-all.mjs` 배열 길이와 `total` 일치 + `fail === 0`. `--scenarios routes-all` 만이면 scenarios 검사 생략. `judge` 는 export 해 `--selftest` 에서 "빈 결과 → FAIL", "skipped 1 → FAIL", "집합 초과 → FAIL" 3건 assert.
- `selectors.mjs`: `export const SEL = { "/admin/customers": { searchInput: …, … } }` 페이지별 사전. 이번 배치는 routes-all 이 쓰는 heading 셀렉터만 채워도 된다(Q2b/Q4 가 확장).

## 6. `scripts/admin-qa/scenarios/routes-all.mjs`
- `export const ROUTES = [ … 31개 … ]` — App.tsx:71-104 의 `/admin/*` 전부(`{ path, kind:"page"|"aux", expectHeading }`; `/admin/login`·`/admin/audit` 는 aux). `expectHeading` 은 각 페이지 컴포넌트의 실제 h1/첫 heading 문자열을 **소스에서 읽어** 적는다(추측 금지, REPORT 에 파일:행).
- 각 라우트: `goto(url, { waitUntil: "domcontentloaded", timeout: 30000 })` → heading 셀렉터 `waitFor({ timeout: 15000 })` → 추가 1500ms 대기(**`networkidle` 금지** — 분석 페이지가 폴링해 끝나지 않는다) → 라우트당 하드 타임아웃 40초(`Promise.race`), 초과 시 그 라우트 FAIL 로 기록하고 다음으로 → 본문에 `관리자 로그인|권한이 없|403` 이 보이면 FAIL, heading 불일치 FAIL, pageErrors·consoleErrors 1건이라도 FAIL, 스크린샷 `_prod_batches/ADMIN_FULL_QA_20260918/shots/<slug>.png`. aux 는 리다이렉트 결과 URL 만 기록(heading 검사 생략).
- `--seed none` 레인은 빈 DB 라 목록이 비어도 heading 은 있어야 한다. 비어서 heading 자체가 안 나오는 페이지가 있으면 그 라우트를 FAIL 로 두고 REPORT 에 파일:행 — **skip 으로 바꾸지 않는다.**

## 7. REPORT_Q2a.md
- verify 5단계 출력 원문 + exit. facts-q2a `summary` 원문(routes 31 / fail 0). `--emulator 10.0.0.1:8080` 로 실행한 exit 2 원문(깨뜨려서). `--selftest` 의 judge 3건 출력. 포트 회수 확인 출력(`netstat` 원문, 3002·8080 없음). health.test.ts 2건 결과. 하네스 전문(마지막 1회).
