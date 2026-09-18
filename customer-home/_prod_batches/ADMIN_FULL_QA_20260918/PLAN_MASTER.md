# ADMIN_FULL_QA_20260918 — 관리자 전수 검증 (마스터, v2: 적대 검수 2눈 반영)

> 이 파일은 **디스패치하지 않는다.** 배치별 `PLAN_Q<n>.md`(프론트매터 `owns`/`owns_source` 실경로)가 계약이고, 이 문서는 공통 규칙·사실·기대값의 원본이다. PLAN_Q<n> 과 충돌하면 PLAN_Q<n> 이 우선.
> v1 → v2 변경: codex(gpt-5.6-sol) 치명 4·높음 9·중간 7, 딥리즈너(opus) 상 16·중 9 반영. 결정 근거는 §9.

## 0. 공통 규칙 (모든 배치)
- 재해석 금지. 계약에 없는 판단은 `open` 으로 보고하고 그 부분만 멈춘다. 미커밋 변경 원복 금지. push 금지. 세컨드브레인 접근 금지.
- **포그라운드만.** 백그라운드(`&`, `start`, run_in_background) 금지. 상주 프로세스(에뮬레이터·dev 서버)는 **직접 띄우지 않는다** — `lane.mjs`(Q2a) 또는 `firebase emulators:exec` 가 자식으로 띄우고 회수한다. 시작 시 하네스 금지, **마지막에 1회**. 단, 허용: verify 명령을 여러 번 실행하는 것.
- **프로덕션 Firestore(coway-2026) 쓰기 금지.** 허용: 에뮬레이터 안(`FIRESTORE_EMULATOR_HOST` 가 spawn env 로 주입된 자식 프로세스)에서는 어떤 문서든 생성·수정·삭제. 프로덕션 **읽기**는 Q1 `--dump` 만.
- **셸 env 프리픽스 금지**(`X=1 node …` 는 cmd/PowerShell 에서 구문 오류, bash 에서도 `&&` 뒤에 전파 안 됨). 레인 값은 플래그(`--emulator 127.0.0.1:8080`)로 받아 스크립트가 `spawn(cmd, args, {env})` 로 자식에 넘긴다. `bash -c`·`sh -c`·`wsl` 금지. `firebase emulators:exec` 의 내부 명령은 **한 줄 `node <파일> …`** 만(Windows 에서 shell:true 재해석).
- 비밀번호 입력·**TOTP 계산·MFA 화면 통과**·MFA 시크릿 복호화·API 키/서비스계정 출력 금지. 허용: `.env` 값을 프로세스 안에서 읽어 쓰기, QA 계정(`.env` GO_LIVE_CHECK_UID) 커스텀 토큰 → REST signInWithCustomToken → IndexedDB 주입 로그인(기존 `_tools/ops/admin-qa-drive.mjs` 방식).
- 파일 200줄 이하(시나리오는 파일을 나눈다). `!` 금지. 새 npm 의존성 금지. 신규 `.mjs` 는 `node --check <file>` 통과 + `node <file> --selftest` 가 assert 기반 자기검사 1개 이상을 실행해 exit 0.
- `server/_core/firestore` 를 테스트 파일에서 직접 import 금지(check-test-isolation 게이트). 재조회 핸들은 `firebase-admin/firestore` 의 `getFirestore()` 로.
- `server/**` 에서 `process.env.X` 직접 참조 금지 — 기존 `env.ts` 주입 패턴(check-env-doc 게이트가 `docs/ENV_VARIABLES.md` 와 양방향 대조).
- REPORT_<배치>.md 는 명령 출력 원문. 각 시나리오는 `누른 것 → 화면 재조회 값 → 문서 필드 단언(expected/actual)` 3줄. "완료"·"정상" 서술만 있는 줄은 무효.
- 작업 완료 후 **반드시 `git add <owns 파일> && git commit -m "<배치ID>: <계약 제목>"`**.

## 1. 사실 (클로드 2026-09-19 00:00~01:10 KST 직접 확인 + 검수 2눈 교차)
| # | 사실 | 근거 |
|---|---|---|
| F1 | firebase-tools 15.29.0 전역, Java 21. `firebase emulators:start --only firestore --project coway-2026` 25초 기동, 기본 포트 8080(firebase.json 에 emulators 절 불필요). firebase.json 은 `코웨이/` 루트에만 있음 → **firebase CLI 는 cwd=코웨이 루트로 실행** | `_emu/emulator.log` |
| F2 | `FIRESTORE_EMULATOR_HOST` 는 SDK 가 **settings 보다 우선** 적용(host, ssl:false, `Bearer owner`) — `.env` 의 서비스계정이 있어도 트래픽은 에뮬레이터로 간다. **Firestore 한정**: Auth·R2·Supabase·Upstash 는 실서비스 → 자격증명은 문자로 열거해 비운다: `SUPABASE_URL= SUPABASE_SERVICE_ROLE_KEY= R2_ACCOUNT_ID= R2_ACCESS_KEY_ID= R2_SECRET_ACCESS_KEY= UPSTASH_REDIS_REST_URL= UPSTASH_REDIS_REST_TOKEN=` | `node_modules/firebase-admin/node_modules/@google-cloud/firestore/build/src/index.js:549,621-629,1244-1252` |
| F3 | 레인은 **하이브리드**다: Firestore 만 에뮬레이터, **Auth 는 프로덕션 coway-2026**(client/src/lib/firebase.ts:5-20 은 app/auth 만, server/firebaseToken.ts:11-23 은 구글 운영 JWK 검증). Auth 쓰기(비밀번호·이메일 변경·계정 삭제)는 시나리오에 넣지 않는다 | 해당 파일 |
| F4 | 브라우저는 Firestore 를 직접 쓰지 않는다(`client/src` 에 `firebase/firestore` import 0건) → 레인 가드는 **서버 프로세스만** 막으면 된다 | grep |
| F5 | 실측 dev(F2 env + `OWNER_OPEN_ID=<QA UID>`) → health verbose = firestore ok / supabase disabled / r2 missing / rateLimitBackend memory. QA 계정 role super_admin 자동 생성 | health.ts:26-92, admin.users.ts:17-21,35-36 |
| F6 | `OWNER_OPEN_ID` 는 **빈 에뮬레이터에서만** 쓴다. 시드 이후 주면 매 로그인마다 super_admin 으로 덮어써(admin.users.ts:21) 프로덕션 QA 계정(president)과 어긋난다 | 같은 파일 |
| F7 | `users` 로그인 upsert 는 `where openId==` 첫 1건, 없으면 `doc(openId).set()` → 시드 후 `openId==QA UID` 문서가 **정확히 1개**여야 한다(0이면 두 벌, 2면 임의 승격) | admin.users.ts:14-42 |
| F8 | 에뮬레이터 켠 채 `vitest run` = 306 files / 1607 pass / 1 skip / 59s. `vitest.setup.ts:39-41` 은 env 미설정 시 **`127.0.0.1:8080` 을 강제 주입**하고 `:48-53` 이 ECONNREFUSED 를 삼킨다 → 하네스의 1607개 테스트 전부 8080 을 향한다. **시드된 레인이 살아 있는 동안 `npm run harness` 금지**(시드 오염). "env 없으면 throw" 가드는 죽은 코드 → 왕복 실측으로 | vitest.setup.ts |
| F9 | `vitest.config.ts:19` include `server/**/*.test.ts` 는 `*.integration.test.ts` 를 잡고, `scripts/harness/01-static-guard.mjs:22` 가 `npx vitest run` 을 게이트로 돈다 → 통합테스트는 기본 config 에서 **exclude** 필수. `vitest.setup.ts:26-29,43` 은 서비스계정을 지우고 `GCLOUD_PROJECT=coway-test` 를 넣는다 → 통합테스트는 **자체 setup + `FIREBASE_PROJECT_ID=coway-2026`** 이어야 시드(coway-2026)를 본다 | 해당 파일 |
| F10 | health 의 에뮬레이터 표식은 env truthiness 로 만들면 증거가 아니다(초기화 후 env 바꾸면 거짓 양성). **Firestore 초기화 직전에 캡처한 host** 를 firestore.ts 가 export 하고 health 가 그 값 + `GET http://<host>/` 프로브(에뮬레이터만 `Ok` 응답)를 반환해야 한다 | firestore.ts:53,94, health.ts:15-17(env 주입) |
| F11 | Firestore 는 없는 컬렉션도 첫 `set()` 으로 만든다 → "marker 쓰기로 프로덕션 탐지" 는 탐지가 아니라 **프로덕션 쓰기**다. 가드는 쓰기 전에 **양성 식별**(GET 프로브 + 캡처 host 일치)이어야 한다 | — |
| F12 | `scripts/seed-catalog-from-manifest.mjs` 는 `--apply` 없으면 DRY-RUN(exit 0, "No changes written"), `--project` 는 로그용이며 구현(`server/db/catalogSeedFromManifest.ts:68-82,150-165`)은 공유 firestore 로 실제 커밋 → env 상속이 빠지면 **프로덕션 쓰기** | 해당 파일 |
| F13 | playwright 1.63.0 은 **`코웨이/node_modules`(루트) 에만** 있고 어느 package.json 에도 미선언. worktree-up.mjs:291-294 는 `<app>/node_modules` 만 정션 → 워크트리에서 `require.resolve("playwright")` 실패 실측 | `_tools/ops/admin-qa-drive.mjs:16` 은 루트 package.json 기준 createRequire 로 우회 중 |
| F14 | `/admin/*` 라우트는 **31개**(App.tsx:71-104, `/admin/login`·`/admin/audit` 리다이렉트 포함). SPA 폴백이라 status 200 은 증거가 아니고 403·로그인 화면도 heading 1개로 찍힌다 | App.tsx |
| F15 | mutation 149건 분류표 `MUTATION_TIERS.md`. 기대 집합 `expected.json`(클로드 생성, **agy 수정 금지**): write-safe 68(A1 17+A2 30+B 21) / destructive 40(C 43−MFA 3) / external 18 / integration(UI 없음) 19 / MFA 제외 4 = 149 | 같은 폴더 |
| F16 | any 캐스트 + 옵셔널 체이닝 호출 4곳(PartnerOnboardingQuestWidget.tsx:20,21 / PartnerTokenIssuer.tsx:54,59): 프로시저가 없으면 조용히 undefined. 실제 클릭으로만 검증 가능 | 해당 파일 |
| F17 | 마스킹 값 `010***`·`ab***@d.com` 은 zod(`consultations.ts:147 z.string().email()`)를 못 통과 → 시드 재제출 시나리오가 코드와 무관하게 FAIL. 마스킹은 **스키마 유효 합성값**으로 | 해당 파일 |
| F18 | 세션 범위 mutation(`admin.revokeSession`·`admin.forceLogout`·`auth.logout`)은 주입 토큰을 무효화 → 시나리오 배열 **마지막** + 재로그인 | MUTATION_TIERS 2행 등 |
| F19 | `check-artifacts.mjs` 는 하네스에 없다(독립 CLI). `wired` 는 client/src·server 만 스캔 → scripts 심볼엔 무의미. ARTIFACTS 경로는 `customer-home/...` 상대 | check-artifacts.mjs:7,47 |
| F20 | `check-handoff.mjs:280-286,369` 는 owns≥3 이면 `owns_source` 필수, 0건 찾는 명령은 거부 → PLAN_Q<n> 은 실경로 배열 + 기존 파일 1개 이상을 찾는 `owns_source` | check-handoff.mjs |
| F21 | SMS·카카오 실발송은 미구현(crmDispatcher.ts:88-131 문구 생성+로그만). 범위 밖 | 해당 파일 |
| F22 | 에이전트는 프로덕션에 세션을 주입하지 않는다(규칙 §8). 따라서 **프로덕션 A1 쓰기·프로덕션 읽기 주행 모두 에이전트가 하지 않는다** → Q3 은 체크리스트+정리 도구, 프로덕션 조회 주행은 계약에서 삭제 | dispatch-discipline.md §8 |

## 2. 계층과 레인 (expected.json 이 원본)
| 그룹 | 내용 | 건수 | 배치 |
|---|---|---|---|
| routes | /admin/* 31 라우트 조회(기대 heading 포함) | 31 | Q2a |
| write-safe | A1·A2·B 중 UI 있는 것(MFA 제외) | 68 | Q2b |
| destructive | C 중 UI 있는 것(MFA 3 제외) | 40 | Q4 |
| external | D 중 UI 있는 것 | 18 | Q4 |
| integration | UI 없음 19(결정 B 대상 4 포함) — createCaller | 19 | Q5 |
| 제외 | securityMfa.enroll.confirm / challenge.verify / regenerateBackupCodes / disable | 4 | 에이전트 금지, 사장님 계정 수동 |

## 3. 레인 가드 (Q1·Q2·Q4·Q5·Q6 에 적용. Q3 는 프로덕션 도구라 별도 §4-Q3)
`scripts/admin-qa/lane-guard.mjs` 의 `assertEmulatorLane({host})` — **어떤 Firestore 쓰기보다 먼저** 아래 순서로:
1. `host` 가 `127.0.0.1:8080` 또는 `localhost:8080`(또는 `--emulator` 로 받은 값이 `127.0.0.1:`/`localhost:` 로 시작) 이 아니면 exit 2.
2. `GET http://<host>/` 가 200 이고 본문에 `Ok` 가 아니면 exit 2(에뮬레이터 전용 응답. 프로덕션 엔드포인트는 이 형태가 아니다).
3. 서버 `/api/health?verbose=1`(x-health-token) 의 `checks.firestoreEmulator` 가 **정확히 `host` 문자열**이 아니면 exit 2(F10: 캡처 host).
4. 그 뒤에만 admin SDK 로 `__qa_lane__/marker` 에 `{startedAt, nonce}` 를 쓴다. SDK 앱은 **전용 named app**(`initializeApp({projectId}, "qa-lane")`)에 `settings({host, ssl:false})` 명시.
5. `--base` 가 `http://localhost:`/`http://127.0.0.1:` 로 시작하지 않으면 exit 2.

## 4. 배치 (파동·의존)
```
W1: Q1(덤프/시드) ∥ Q2a(레인 러너·가드·주행기·31라우트·health) ∥ Q3(프로덕션 A1 체크리스트+정리도구)
    → 클로드 통합(cherry-pick → main) → 그 커밋에서 W2 워크트리
W2: Q2b(write-safe 68) ∥ Q5(integration 19)
    → 통합
W3: Q4(destructive 40 + external 18)      ← 8080·3002 레인을 혼자 써야 하므로 단독
    → 통합
W4: Q6(하네스 게이트 + README)
```
- 워크트리: Q1·Q3·Q5·Q6 는 worktree, **Q2a·Q2b·Q4 는 playwright(F13) 때문에 메인 저장소 `customer-home` 에서** 실행(같은 파동에 메인 저장소 배치는 1개만 — W1 Q2a, W2 Q2b, W3 Q4 로 이미 그렇게 배열됨). 단, 허용: `drive.mjs` 가 `require.resolve("playwright")` 실패 시 `git rev-parse --git-common-dir` 의 부모 `node_modules/playwright` 로 폴백하면 워크트리에서도 된다 — 구현하면 REPORT 에 실측을 붙인다.
- 시드는 `_emu/`(미추적) 가 아니라 **`customer-home/scripts/admin-qa/seed/`(추적, 마스킹·합성값)** 에 export. 파동마다 새 워크트리가 그대로 본다.
- 각 배치 verify 는 `… && node scripts/check-artifacts.mjs Q<n>` 로 끝난다(F19).

### Q1 — 프로덕션 마스킹 덤프 → 에뮬레이터 시드 (worktree)
- owns: `scripts/admin-qa/firestore-dump.mjs`, `scripts/admin-qa/seed.config.mjs`, `scripts/admin-qa/mask.mjs`, `scripts/admin-qa/mask.test.mjs`, `scripts/admin-qa/seed/**`, `scripts/seed-catalog-from-manifest.mjs`, `server/db/catalogSeedFromManifest.ts`, `_prod_batches/REPORT_Q1.md`
- verify: `node --check scripts/admin-qa/firestore-dump.mjs && node scripts/admin-qa/firestore-dump.mjs --selftest && node scripts/admin-qa/firestore-dump.mjs --dump --out scripts/admin-qa/seed/dump.json && node scripts/admin-qa/firestore-dump.mjs --load-and-verify --in scripts/admin-qa/seed/dump.json --export scripts/admin-qa/seed/export && npm run harness && node scripts/check-artifacts.mjs Q1`
- 명세:
  - `--dump`(프로덕션 읽기 전용): `FIRESTORE_EMULATOR_HOST` 가 설정돼 있으면 exit 2. 서비스계정은 `.env` 에서 프로세스 안에서만. `seed.config.mjs` const 표: users 5(QA UID 문서 `where openId==GO_LIVE_CHECK_UID` 1 + role pending/agent/manager/president 각 1) · consultationRequests 10(status 5종×2, 없으면 있는 만큼) · consultationActivities 5 · auditLogs 20 · systemConfigs 전량 · legal_docs 전량 · catalogTags 3 · organizationUnits 3 · referralCodes 5 · partnerLeads 5 · partnerSettlements 3 · partnerHeroSlides 3 · partnerCareerCards 3. **문서 id 보존.**
  - `mask.mjs`: 전화 → `010` + 해시 기반 8자리, 이메일 → `qa+<hash>@example.invalid`, 이름 → 첫 글자+`**`, `token|secret|hash|Enc|password` 로 끝나는 키·`secretEnc`·`backupCodeHashes` → `[masked]`, **Timestamp → `{"__ts__": iso}`**(중첩·배열 안 포함, 재귀). `mask.test.mjs`: 마스킹 결과가 `server/routers/consultations.ts` 의 zod 입력 스키마를 통과(phone·email) 1건, `[masked]` 1건, Timestamp 재귀 왕복 1건, 중첩 배열 1건.
  - `--load-and-verify --in --export`: 자기 자신이 `firebase emulators:exec --only firestore --project coway-2026 --export-on-exit <export> "node scripts/admin-qa/firestore-dump.mjs --load-inner --in <in>"` 를 **cwd=코웨이 루트**로 spawn(argv 배열, shell:false)한다. `--load-inner` 는 자식이라 env 에 `FIRESTORE_EMULATOR_HOST` 가 있다 → §3 의 1·2 를 통과한 named app 으로 주입 → `Timestamp.fromDate` 복원 → **QA UID 문서 정확히 1개**(0이면 `users/{QA_UID}` 를 role president 로 생성, 2 이상이면 exit 1) → `scripts/seed-catalog-from-manifest.mjs --apply --project coway-2026` 을 argv spawn(env 상속) → 검증: 컬렉션별 건수 일치, **모든 로드 문서를 재귀 순회해 `__ts__` 였던 경로가 전부 `toDate` 함수를 가짐**, `products`·`productRentalPlans`·`productPositions` 건수>0. 하나라도 어긋나면 exit 1.
  - `server/db/catalogSeedFromManifest.ts` 의 apply 경로에 fail-closed: `options.emulatorHost` 를 받아 실제 클라이언트 settings 의 host 와 다르거나 비어 있으면 throw(호출부 `seed-catalog-from-manifest.mjs` 가 `process.env.FIRESTORE_EMULATOR_HOST` 를 넘긴다 — scripts 는 env 직접 참조 허용). **기존 프로덕션 시드 용도(`--apply` 만, emulatorHost 없음)는 `--allow-prod` 플래그가 있을 때만** 허용해 기존 기능을 유지한다.
  - 시드 export 는 마스킹·합성값이므로 추적 커밋 대상. `dump.json` 도 커밋.
- 테스트: mask.test.mjs 4건 이상. `--dump` 를 에뮬레이터 env 자식으로 실행 → exit 2 원문. QA UID 1개 검증 출력 원문.

### Q2a — 레인 러너·가드·주행기·31 라우트·health (메인 저장소)
- owns: `scripts/admin-qa/lane.mjs`, `scripts/admin-qa/run-inside.mjs`, `scripts/admin-qa/lane-guard.mjs`, `scripts/admin-qa/auth.mjs`, `scripts/admin-qa/drive.mjs`, `scripts/admin-qa/assert.mjs`, `scripts/admin-qa/selectors.mjs`, `scripts/admin-qa/scenarios/routes-all.mjs`, `server/_core/firestore.ts`, `server/_core/health.ts`, `server/_core/env.ts`, `server/health.test.ts`, `_prod_batches/REPORT_Q2a.md`
- 선행(클로드): `docs/ENV_VARIABLES.md` 에 `FIRESTORE_EMULATOR_HOST` 행 추가(§5). Q1 의 `scripts/admin-qa/seed/export` 가 main 에 있음(W1 은 병렬이므로 Q2a verify 의 `--seed` 는 **Q1 통합 전에는 `--seed none`** 으로 빈 에뮬레이터 + `OWNER_OPEN_ID` 자동 생성으로 돈다. 계약 verify 는 그 형태다).
- verify: `node --check scripts/admin-qa/lane.mjs && node scripts/admin-qa/lane.mjs --selftest && node scripts/admin-qa/lane.mjs --emulator 127.0.0.1:8080 --seed none --scenarios routes-all --out _prod_batches/ADMIN_FULL_QA_20260918/facts-q2a.json && npm run harness && node scripts/check-artifacts.mjs Q2a`
- 명세:
  - `lane.mjs`(단일 포그라운드 명령): ① `GET http://127.0.0.1:8080/` 가 살아 있으면 **attach**(기동 안 함), 아니면 `firebase emulators:exec --only firestore --project coway-2026 [--import <seed/export>] "node scripts/admin-qa/run-inside.mjs <같은 인자>"` 를 cwd=코웨이 루트, argv 배열로 spawn. `--export-on-exit` **금지**(시드 오염). ② 종료 시 자식 트리 전부 종료(`taskkill /PID <pid> /T /F`), 포트 `[selectedPort, 8080]` 리스너가 닫힐 때까지 최대 15초 확인, 남으면 exit 1. ③ 단계별 타임아웃 상수: routes 6분 / write-safe 20분 / destructive 20분 / external 6분 / integration 5분.
  - `run-inside.mjs`: 포트 선택(`[3002, 3012]` 중 첫 빈 것 = `selectedPort`) → dev 서버를 `spawn("npm", ["run","dev"], {env: {...process.env, PORT: selectedPort, MFA_ENFORCE:"false", FIREBASE_PROJECT_ID:"coway-2026", SUPABASE_URL:"", SUPABASE_SERVICE_ROLE_KEY:"", R2_ACCOUNT_ID:"", R2_ACCESS_KEY_ID:"", R2_SECRET_ACCESS_KEY:"", UPSTASH_REDIS_REST_URL:"", UPSTASH_REDIS_REST_TOKEN:"", ...( --seed none 이면 OWNER_OPEN_ID: <QA UID from .env>)}})` → health 대기 60초 → §3 가드 → `drive.mjs --base http://localhost:<selectedPort>` → facts 에 `lane:{emulator:host, port:selectedPort, nonce}` 기록 → dev 종료.
  - `firestore.ts`: 초기화 직전 `const firestoreHost = env.FIRESTORE_EMULATOR_HOST ?? null` 캡처 후 export(`env.ts` 에 `firestoreEmulatorHost: process.env.FIRESTORE_EMULATOR_HOST ?? ""` 추가). `health.ts` verbose `checks.firestoreEmulator` = 캡처 host(없으면 `null`). `server/health.test.ts`(기존 파일에 추가) 2케이스: 캡처 host 있음/없음 — `process.env` 전역 오염 없이 env 주입으로.
  - `auth.mjs`: 기존 admin-qa-drive.mjs 로그인 이식. `relogin()` export. `drive.mjs`: **`page.on("pageerror")`·`page.on("console")`(type error) 리스너는 `newPage()` 직후**. `--scenarios a,b` 동적 import(`scenarios/<name>.mjs` 또는 `scenarios/<name>-*.mjs` 글롭). 시나리오 인터페이스 `export default [{ id, page, expectHeading?, run: async ({page, adminDb, relogin}) => ({ ui, doc:{collection,id,field,expected} }) }]`. **F18 세션 mutation 은 배열 마지막 + 실행 후 `relogin()`**.
  - `assert.mjs`: `doc` 을 named app 으로 재조회, `field===expected`. facts 스키마 `{ lane, routes:{[path]:{heading, expectHeading, pageErrors[], consoleErrors[], screenshot}}, scenarios:{[id]:{pass, ui, doc:{…,actual}, skipped?}}, summary:{routes:{total,fail}, scenarios:{total,pass,fail,skipped}} }`. **exit 조건**: `expected.json` 의 해당 그룹 ID 집합과 `scenarios` 키 집합이 **완전 일치**, `skipped` 는 `expected.json.allowedSkips` 에 있는 id 만(현재 빈 배열), `fail===0`, routes 는 `routes-all.mjs` 의 const 배열 길이(31)와 일치. 하나라도 어긋나면 exit 1. `--scenarios routes-all` 만일 때는 scenarios 검사 생략.
  - `selectors.mjs`: 페이지별 셀렉터 사전(role/name 우선, 없으면 CSS). `data-testid` 소스 추가 금지 — 대신 여기 등록. 단, 허용: 등록된 셀렉터가 못 찾으면 시나리오는 FAIL 이지 skip 이 아니다.
  - `routes-all.mjs`: 31개 const 배열 `{path, kind:"page"|"aux", expectHeading}`(`/admin/login`·`/admin/audit` 는 aux). 본문에 `관리자 로그인|권한이 없|403` 이 보이면 FAIL, `expectHeading` 불일치 FAIL, pageErrors·consoleErrors 1건이라도 FAIL. 라우트당 스크린샷 1장(`_prod_batches/ADMIN_FULL_QA_20260918/shots/`).
- 테스트: health.test.ts 2건. facts-q2a summary 원문(routes 31/0). 가드를 **깨뜨려서**: `--emulator 10.0.0.1:8080` → exit 2 원문.

### Q3 — 프로덕션 A1 17건 **사장님 수동 체크리스트 + 정리 도구** (worktree)
- 근거: F22. 에이전트는 프로덕션에 로그인·클릭하지 않는다. 사장님이 체크리스트대로 누르고, 남은 문서만 도구가 찾아 정리한다.
- owns: `scripts/admin-qa/prod-a1-checklist.md`, `scripts/admin-qa/prod-cleanup.mjs`, `scripts/admin-qa/prod-cleanup.test.mjs`, `_prod_batches/REPORT_Q3.md`
- verify: `node --check scripts/admin-qa/prod-cleanup.mjs && node scripts/admin-qa/prod-cleanup.mjs --selftest && npx vitest run scripts/admin-qa/prod-cleanup.test.mjs && npm run harness && node scripts/check-artifacts.mjs Q3`
- 명세:
  - `prod-a1-checklist.md`: MUTATION_TIERS A1 17건을 **화면 경로·누를 버튼·입력값(`QA_<YYYYMMDD>_<seq>` 접두어, `visible=false`/`enabled=false`)·기대 결과·되돌리기 버튼** 5열로. `consultations.create`·resendSms 없음. 마지막에 "정리: `node scripts/admin-qa/prod-cleanup.mjs --prefix QA_<날짜>`" 안내.
  - `prod-cleanup.mjs`: **최상위 부수효과 0**(초기화·네트워크 전부 함수 안). `--prefix` 필수. 대상 컬렉션 상수(A1 이 문서를 남길 수 있는 곳: products, organizationUnits, catalogTags, partnerHeroSlides, partnerCareerCards, special_codes, savedFilters). 이름/라벨/코드 필드가 prefix 로 **시작**하는 문서만 목록화. `--confirm` 없으면 목록 출력 exit 0(삭제 0). `--confirm` 이 있어도 문서를 **재조회해 prefix 재확인** 후 삭제, 삭제 건수 출력. `FIRESTORE_EMULATOR_HOST` 가 있으면 그쪽(테스트용)으로.
  - `prod-cleanup.test.mjs`: 순수 함수 `selectTargets(docs, prefix)`·`resolveMode(flags)` 만 단언(prefix 불일치 제외 / `--confirm` 없으면 `list` / 있으면 `delete` / prefix 없으면 throw). **스크립트를 spawn 하지 않는다.**
- 테스트: 위 4건 이상.

### Q2b — write-safe 68 시나리오 (메인 저장소, Q1·Q2a 통합 후)
- 선행: `git log --oneline -8` 에 `Q1:`·`Q2a:`·`Q3:`. `scripts/admin-qa/seed/export` 존재.
- owns: `scripts/admin-qa/scenarios/write-safe-*.mjs`, `scripts/admin-qa/selectors.mjs`, `_prod_batches/REPORT_Q2b.md`
- verify: `node scripts/admin-qa/lane.mjs --emulator 127.0.0.1:8080 --seed scripts/admin-qa/seed/export --scenarios routes-all,write-safe --out _prod_batches/ADMIN_FULL_QA_20260918/facts-q2b.json && npm run harness && node scripts/check-artifacts.mjs Q2b`
- 명세: `expected.json.groups["write-safe"]` 68개 id **전부**, 각각 실제 버튼·폼으로 mutation 발생 + `doc` 단언. A1 은 create→update→delete 한 시나리오, 마지막에 문서 부재 단언. `products.upsert` visible=false, `upsertHeroSlide`/`upsertCareerCard` enabled=false(화면에 토글이 없으면 **skip 이 아니라 `open` 보고** — 클로드가 allowedSkips 에 넣을지 결정). `securityMfa.enroll.start` 는 시작만(시크릿 QR 을 읽거나 TOTP 계산 금지, 문서에 `mfa_enroll_start` 잔여가 남는 것까지 단언). F16 4곳은 실제 클릭 → 응답 200 + 문서 변화. F18 세션 3건 마지막.
- 테스트: facts-q2b summary `scenarios: total 68 / pass 68 / fail 0 / skipped 0` 원문.

### Q5 — UI 없음 19건 통합테스트 (worktree, Q1 통합 후)
- owns: `server/adminMutations.integration.test.ts`(분할 허용 `server/adminMutations.*.integration.test.ts`), `server/integration.setup.ts`, `vitest.integration.config.ts`, `vitest.config.ts`(exclude 1줄만), `package.json`(`"test:integration"` 1줄만), `scripts/admin-qa/check-integration.mjs`, `_prod_batches/REPORT_Q5.md`
- verify: `node scripts/admin-qa/lane.mjs --emulator 127.0.0.1:8080 --seed scripts/admin-qa/seed/export --integration --out _prod_batches/ADMIN_FULL_QA_20260918/facts-q5.json && npm run harness && node scripts/check-artifacts.mjs Q5`
  (`lane.mjs --integration` 은 Q2a 가 만든 훅: dev 서버 없이 에뮬레이터 수명 안에서 `npx vitest run --config vitest.integration.config.ts --reporter=json --outputFile <facts>` 를 spawn 하고 `check-integration.mjs` 로 판정. Q2a 는 이 플래그의 **자리만** 만들고(`--integration` 이면 `scripts/admin-qa/check-integration.mjs` 를 spawn) 본체는 Q5 가 만든다.)
- 명세:
  - `vitest.config.ts`: `exclude: ["**/*.integration.test.ts"]` 추가(F9). `vitest.integration.config.ts`: include 그 패턴만, `setupFiles: ["./server/integration.setup.ts"]`(vitest.setup.ts 재사용 금지 — F9), `env: { FIREBASE_PROJECT_ID: "coway-2026", MFA_ENFORCE: "false" }`.
  - `integration.setup.ts` `beforeAll`: `__qa_lane__/probe` write→read→delete 왕복 5초 안에 실패하면 throw(F8). 첫 단언: `systemConfigs` 건수>0(시드 실존).
  - 테스트: `expected.json.groups.integration` 19개 id 각각 `describe(id)` — `appRouter.createCaller` 직접 호출, **db 목 금지**(`firebaseToken.verifyFirebaseIdToken` 목만 허용). 실행 → `getFirestore()` 재조회 → 존재/부재/필드 단언. 거부 케이스는 실행 전후 대상 컬렉션 문서 수·updatedAt 동일(부수효과 0). 결정 B 대상 4건(`admin.forceLogout`, `partnerAdmin.revealBankAccount`, `partnerSettlement.confirmHq`, `appointments.create`)은 추가로 **클라이언트 호출 0건 grep 출력**을 REPORT 에.
  - `check-integration.mjs`: vitest JSON 결과에서 `describe` 이름 집합 == expected 19, skipped 0, `package.json` 의 `test:integration` 에 `--passWithNoTests` 부재 grep. 어긋나면 exit 1.
- 테스트: 19 describe, 각 재조회 단언 1개 이상.

### Q4 — destructive 40 + external 18 (메인 저장소, W2 통합 후, 단독)
- owns: `scripts/admin-qa/scenarios/destructive-*.mjs`, `scripts/admin-qa/scenarios/external-*.mjs`, `scripts/admin-qa/selectors.mjs`, `_prod_batches/REPORT_Q4.md`
- verify: `node scripts/admin-qa/lane.mjs --emulator 127.0.0.1:8080 --seed scripts/admin-qa/seed/export --scenarios destructive,external --out _prod_batches/ADMIN_FULL_QA_20260918/facts-q4.json && npm run harness && node scripts/check-artifacts.mjs Q4`
- 명세: expected `destructive` 40·`external` 18 **전부**. 사후 상태 단언(문서 부재·role·flag·status). 거부 경로(낮은 권한 계정·잘못된 입력)는 부수효과 0회(문서 수·updatedAt). external 은 자격증명이 비어 있으므로 폴백 경로 단언(R2 → `/assets/<key>` 가짜 URL, Supabase → `sync_failures` 기록 등), facts 에 `unverified:"external"`. **MFA 4건은 목록에 없어야 한다**(expected 가 이미 제외). 시나리오는 자기 대상 문서를 먼저 만들고 파괴한다(시드 문서 삭제 금지). F18 세션 3건 마지막 + relogin.
- 테스트: facts-q4 summary `58/58/0/0` 원문. 부수효과 0회 단언이 걸린 id 목록.

### Q6 — 하네스 게이트 + README (worktree, 전부 통합 후)
- owns: `scripts/check-admin-qa.mjs`, `scripts/check-admin-qa.test.mjs`, `scripts/harness.mjs`(import 1줄 + `tier1.gates.push(await checkAdminQaGate(baseDir));` 1줄, 기존 `homeContrastGate` 직후), `scripts/admin-qa/README.md`, `_prod_batches/REPORT_Q6.md`
- verify: `npm run harness && node scripts/admin-qa/lane.mjs --emulator 127.0.0.1:8080 --seed scripts/admin-qa/seed/export --scenarios routes-all,write-safe,destructive,external --integration --out _prod_batches/ADMIN_FULL_QA_20260918/facts-full.json && ADMIN_QA_FULL=1 npm run harness && node scripts/check-artifacts.mjs Q6`
  (마지막 명령의 `ADMIN_QA_FULL=1` 은 env 프리픽스가 아니라 **`node scripts/check-admin-qa.mjs --full`** 로 대체한다. 즉: `… && node scripts/check-admin-qa.mjs --full && node scripts/check-artifacts.mjs Q6`)
- 명세:
  - 게이트 두 모드. **평시**(`npm run harness`): `facts-full.json` 이 7일 이내 + `lane.nonce` 존재 + summary 가 expected 전 그룹과 완전 일치·fail 0·skipped 0·routes 31 이면 PASS, 아니면 FAIL(메시지에 `node scripts/admin-qa/lane.mjs … --out facts-full.json` 안내). **`--full`**: `lane.mjs` 를 spawn 해 전 그룹 주행 후 같은 판정. `firebase --version` 실패 → FAIL(skip 아님). 8080 이 살아 있으면 attach(§4 lane.mjs 와 동일).
  - 단계별 타임아웃은 lane.mjs 상수를 쓴다. REPORT 에 **`--full` 3회 실측 시간**(단계별) 을 붙이고 5분 예산 가정을 폐기한다.
  - `check-admin-qa.test.mjs`: 판정 함수 단위 3건(오래된 facts → FAIL, 집합 불일치 → FAIL, skipped>0 → FAIL).
  - `README.md`: 레인 기동 1줄(lane.mjs), 시드 갱신(Q1 verify 명령), 시나리오 추가 규약(id = expected.json 에 먼저 추가 → 클로드 승인 → 시나리오), 프로덕션 A1 절차(체크리스트 + 정리 도구), 하이브리드 레인(F3) 경고.
- 테스트: 게이트를 깨뜨려서 — facts-full.json 복사본의 한 id 를 지운 임시 파일로 FAIL 원문, 원복.

## 5. 클로드 몫
- `docs/ENV_VARIABLES.md` 에 `FIRESTORE_EMULATOR_HOST` 행(Q2a 전). 디스패치 전 `npm run harness` exit 0 확인(레드 상태 디스패치 금지). 지금 떠 있는 내 에뮬레이터·dev 서버 종료, `_emu/` 삭제.
- ARTIFACTS.json Q1/Q2a/Q3/Q2b/Q5/Q4/Q6. `expected.json`·`MUTATION_TIERS.md` 는 클로드만 수정. `PLAN_Q<n>.md` 분리(실경로 `owns` + `owns_source`), 파동별 통합(cherry-pick), 검수 9항목.
- **하지 않는 것**: 프로덕션 A1 실행·정리 실행(사장님), Firestore 인덱스/규칙 배포, 스테이징 프로젝트(STAGING_SETUP.md).

## 6. 시간 (정직)
| 파동 | 안티 | 검수·통합 |
|---|---|---|
| 반영·분리·ARTIFACTS·스냅샷 | — | 25분 |
| W1 Q1∥Q2a∥Q3 | 20분 | 45분 |
| W2 Q2b∥Q5 | 20분 | 30분 |
| W3 Q4 | 20분 | 15분 |
| W4 Q6 | 20분 | 15분 |
| 재시도 2회 | 40분 | 30분 |
| 보고·금고 | — | 30분 |
| **합계 약 5시간 10분** | | |
| (별도) 프로덕션 A1 17건 — 사장님 체크리스트 수동 | — | 30분 |

## 7. 이 계약으로도 못 보는 것
복합 인덱스(에뮬레이터 자동 생성. 기존 `check-index-parity` 게이트 + STAGING_SETUP.md 가 유일한 완전 커버 — "프로덕션 조회로 대체" 문장은 F22 로 삭제), Security Rules(서버 admin SDK), R2 실업로드, Supabase 미러 도달, 본사 전송·알림 도달, MFA 4건과 MFA 강제 경로(사장님 계정), Vercel 런타임, 실데이터 규모, SMS·카카오(미구현).

## 8. 사장님 결정
- 결정 A: 프로덕션 A1 17건은 **사장님이 체크리스트로 수동**(에이전트 프로덕션 세션 금지). 시점만 정하면 된다.
- 결정 B: UI 없는 고위험 4건은 통합테스트로 동작만 확인, 삭제·화면 추가는 별건.

## 9. v2 결정 카드
- **결정**: 프로덕션 쓰기·읽기 주행을 에이전트 계약에서 전부 제거(Q3 → 체크리스트+정리도구), 상주 프로세스는 단일 러너 `lane.mjs` 가 소유, 완료 판정은 클로드 소유 `expected.json` 집합 일치.
- **이유**: 검수 2눈이 독립적으로 같은 세 구멍을 찾았다 — ① marker 쓰기가 프로덕션 쓰기다 ② skipped/빈 결과가 PASS 다 ③ env 프리픽스·백그라운드 전제가 Windows 헤드리스에서 안 돈다. 세 구멍 모두 "안티가 문자 그대로 실행하면 우회되는" 유형이라 문구가 아니라 구조(가드 순서·집합 일치·러너 소유)로 막았다.
- **제약**: playwright 는 루트 node_modules 에만(메인 저장소 배치 1개/파동), 8080·3002 단일 레인(Q4 단독 파동), Auth 는 프로덕션(하이브리드), 에뮬레이터는 인덱스를 안 본다.
- **다음 확인**: W1 통합 후 `lane.mjs --seed export` 가 QA 계정 president 로 로그인되는지(F6·F7), Q6 `--full` 3회 실측 시간.
