---
intent: "관리자 전수 검증 Q1 — 프로덕션 Firestore 문서를 마스킹(합성값)해 덤프하고, 로컬 에뮬레이터에 주입·검증·export 하는 시드 도구. 이후 Q2b/Q4/Q5 주행의 데이터 기반. 프로덕션 쓰기 0"
risk: medium
owns_source: 'ls scripts/seed-catalog-from-manifest.mjs server/db/catalogSeedFromManifest.ts'
owns:
  - scripts/admin-qa/firestore-dump.mjs
  - scripts/admin-qa/seed.config.mjs
  - scripts/admin-qa/mask.mjs
  - scripts/admin-qa/mask.test.mjs
  - scripts/admin-qa/seed/**
  - scripts/seed-catalog-from-manifest.mjs
  - server/db/catalogSeedFromManifest.ts
  - server/db/catalogSeedGuard.ts
  - _prod_batches/REPORT_Q1.md
verify: node --check scripts/admin-qa/firestore-dump.mjs && node scripts/admin-qa/firestore-dump.mjs --selftest && node scripts/admin-qa/firestore-dump.mjs --dump --out scripts/admin-qa/seed/dump.json && node scripts/admin-qa/firestore-dump.mjs --load-and-verify --in scripts/admin-qa/seed/dump.json --export scripts/admin-qa/seed/export && npm run harness && node scripts/check-artifacts.mjs Q1
attempt: 1
prior_failure:
  - none
open:
  - none
---

# Q1: 프로덕션 마스킹 덤프 → 에뮬레이터 시드 도구

**먼저 읽어라**: `_prod_batches/ADMIN_FULL_QA_20260918/PLAN_MASTER.md` §0(공통 규칙)·§1 사실 F1·F2·F7·F11·F12·F17·§3 레인 가드·§4-Q1. 이 파일은 그 요약이며 충돌 시 마스터가 우선.

## 절대 규칙
- 포그라운드만. 에뮬레이터를 직접 띄우지 않는다 — `--load-and-verify` 가 `firebase emulators:exec` 를 자식으로 spawn 한다(아래). 시작 시 하네스 금지, 마지막 1회.
- **프로덕션 쓰기 0.** `--dump` 는 읽기만. `FIRESTORE_EMULATOR_HOST` 가 프로세스 env 에 있으면 `--dump` 는 exit 2. 허용: 에뮬레이터 자식 프로세스 안(`--load-inner`)에서는 자유롭게 쓴다.
- 셸 env 프리픽스(`X=1 node …`)·`bash -c`·백그라운드 금지. 자식은 `spawn(cmd, argv[], {env, shell:false})`. firebase CLI 는 **cwd=`C:/Users/cs376/안티그래비티/코웨이`**(firebase.json 위치).
- 서비스계정·시크릿 출력 금지(`.env` 에서 프로세스 안에서만 읽는다). 새 npm 의존성 금지. 파일 200줄 이하(`catalogSeedFromManifest.ts` 는 196줄이라 가드는 `server/db/catalogSeedGuard.ts` 로 분리). `!` 금지.
- 작업 끝에 `git add <owns> && git commit -m "Q1: 프로덕션 마스킹 덤프 → 에뮬레이터 시드 도구"`.

## 1. `scripts/admin-qa/mask.mjs` (순수 함수, `export function maskDoc(obj)` / `export function reviveDoc(obj, Timestamp)`)
- 전화(`/phone|전화/i` 키): `"010" + 8자리`(원값 sha1 앞 8자리를 숫자로 변환, 결정적). 이메일(`/email/i`): `qa+<sha1 앞 8>@example.invalid`. 이름(`^(name|customerName|displayName)$`): 첫 글자 + `**`.
- `/(token|secret|hash|Enc|password)$/i` 또는 `^(secretEnc|backupCodeHashes)$` 키 → `"[masked]"`.
- Firestore `Timestamp`(`toDate` 함수를 가진 값) → `{"__ts__": iso}`. **재귀**: 중첩 객체·배열 안까지. `reviveDoc` 은 `__ts__` → `Timestamp.fromDate(new Date(iso))` 재귀 복원.
- `mask.test.mjs`(vitest): ① 마스킹 결과의 phone·email 이 `server/routers/consultations.ts` 의 zod 입력 스키마(`createConsultationInput` 같은 export 를 import 하거나, 없으면 같은 정규식·`z.string().email()` 로 재구성해 REPORT 에 근거) 를 통과 ② `secretEnc` → `[masked]` ③ 중첩 배열 안 Timestamp 왕복 후 `typeof v.toDate === "function"` ④ 같은 입력은 같은 출력(결정적).

## 2. `scripts/admin-qa/seed.config.mjs`
```js
export const QA_UID_ENV = "GO_LIVE_CHECK_UID";
export const SEED = [
  { collection: "users", limit: 5, pick: [{ where: ["openId", "==", "$QA_UID"], limit: 1 }, { where: ["role","==","pending"], limit: 1 }, { where: ["role","==","agent"], limit: 1 }, { where: ["role","==","manager"], limit: 1 }, { where: ["role","==","president"], limit: 1 }] },
  { collection: "consultationRequests", limit: 10, pick: ["new","contacted","scheduled","completed","cancelled"].map(s => ({ where: ["status","==",s], limit: 2 })) },
  { collection: "consultationActivities", limit: 5 }, { collection: "auditLogs", limit: 20 },
  { collection: "systemConfigs", limit: 500 }, { collection: "legal_docs", limit: 50 },
  { collection: "catalogTags", limit: 3 }, { collection: "organizationUnits", limit: 3 },
  { collection: "referralCodes", limit: 5 }, { collection: "partnerLeads", limit: 5 }, { collection: "partnerSettlements", limit: 3 },
  { collection: "partnerHeroSlides", limit: 3 }, { collection: "partnerCareerCards", limit: 3 },
];
```
`pick` 의 where 결과가 0건이면 그 pick 은 건너뛰고 REPORT 에 "0건" 표기(status 값이 실제와 다르면 실제 status 값을 `--dump` 가 로그로 출력). **문서 id 보존.** 컬렉션 이름이 실제와 다르면(예: `legal_docs` vs `legalDocs`) 실제 이름으로 고치고 REPORT 에 근거(`server/db/*.ts` 의 `collection("…")` grep 원문).

## 3. `scripts/admin-qa/firestore-dump.mjs` (CLI, 최상위 부수효과 0 — 모든 동작은 `main()` 안)
- `--selftest`: mask 왕복·SEED 형식 assert 후 exit 0.
- `--dump --out <파일>`: env 에 `FIRESTORE_EMULATOR_HOST` 있으면 exit 2. `.env` 의 `FIREBASE_SERVICE_ACCOUNT_JSON` 으로 named app `"qa-dump"` 초기화(프로젝트 coway-2026). SEED 대로 읽어 `maskDoc` 후 `{ meta:{dumpedAt, qaUid: "<masked>"}, collections:{[name]: [{id, data}]} }` 를 JSON 저장. 쓰기 API 호출 0(코드에 `.set(`·`.add(`·`.update(`·`.delete(`·`batch(` 가 `--dump` 경로에 없어야 한다).
- `--load-and-verify --in <파일> --export <dir>`: `spawn("firebase", ["emulators:exec","--only","firestore","--project","coway-2026","--export-on-exit",<export 절대경로>, "node <이 파일 절대경로> --load-inner --in <in 절대경로>"], { cwd: "C:/Users/cs376/안티그래비티/코웨이", stdio:"inherit", shell: process.platform==="win32" })` — Windows 는 `firebase.cmd` 라 shell 이 필요하다. 이때 내부 명령은 **한 줄 node 명령**만. 자식 exit code 를 그대로 반환. 끝나면 `<export>` 아래에 `firebase-export-metadata.json` 이 존재하는지 확인, 없으면 exit 1.
- `--load-inner --in <파일>`(emulators:exec 의 자식이라 env 에 `FIRESTORE_EMULATOR_HOST` 가 있다): 
  1. 레인 가드: env host 가 `127.0.0.1:`/`localhost:` 로 시작하지 않으면 exit 2. `GET http://<host>/` 본문이 `Ok` 가 아니면 exit 2.
  2. named app `"qa-load"` = `initializeApp({ projectId: "coway-2026" }, "qa-load")` + `getFirestore(app).settings({ host, ssl:false })`.
  3. 컬렉션별 `reviveDoc` 후 `doc(id).set(data)`(배치 400 단위).
  4. **QA UID 문서 정확히 1개**: `where("openId","==",QA_UID)` 건수 0 → `users/<QA_UID>` 를 `{ openId: QA_UID, role: "president", name: "QA 점검", email: "qa+check@example.invalid", createdAt/updatedAt/lastSignedIn: now }` 로 생성하고 REPORT 에 "생성"; 2 이상 → exit 1.
  5. 카탈로그: `spawn(process.execPath, ["scripts/seed-catalog-from-manifest.mjs","--apply","--project","coway-2026"], { cwd: customer-home, env: process.env, stdio:"inherit" })` exit 0 확인.
  6. 검증: 컬렉션별 건수 == dump 건수(users 는 +1 가능), **모든 로드 문서를 재귀 순회해 dump 에서 `__ts__` 였던 경로가 전부 `toDate` 함수를 가짐**(하나라도 문자열이면 exit 1), `products`·`productRentalPlans`·`productPositions` 건수 > 0.
  7. 요약 JSON 을 stdout 에 출력(컬렉션별 건수, ts 검증 경로 수, QA 문서 처리).

## 4. 카탈로그 시드 fail-closed (`server/db/catalogSeedGuard.ts` 신규 + 두 파일 수정)
- `catalogSeedGuard.ts`: `export function assertSeedTarget({ emulatorHost, allowProd }: { emulatorHost?: string; allowProd?: boolean })` — `emulatorHost` 가 있으면 `127.0.0.1:`/`localhost:` 로 시작해야 하고, 없으면 `allowProd === true` 여야 한다. 아니면 `throw new Error("catalog seed: refusing — set FIRESTORE_EMULATOR_HOST or pass --allow-prod")`.
- `catalogSeedFromManifest.ts`: apply(실제 커밋) 경로 **직전**에 `assertSeedTarget(options)` 호출. `options` 타입에 `emulatorHost?`·`allowProd?` 추가. 200줄 초과 금지(초과하면 옵션 파싱 등을 guard 파일로 더 옮긴다).
- `seed-catalog-from-manifest.mjs`: CLI 에 `--allow-prod` 플래그 파싱, `emulatorHost: process.env.FIRESTORE_EMULATOR_HOST` 를 옵션으로 전달(scripts 는 env 직접 참조 허용). dry-run(`--apply` 없음) 동작은 그대로.
- **기존 프로덕션 시드 사용법이 바뀐다**: 이제 `--apply --allow-prod` 여야 프로덕션에 쓴다. REPORT 에 명시.

## 5. REPORT_Q1.md
- verify 명령 6단계 각각의 출력 원문 + exit code. `--dump` 를 `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080` 인 자식으로 실행(`node -e` 로 spawn env 지정)했을 때 exit 2 원문. `--load-inner` 요약 JSON 원문. `seed/export` 디렉터리 목록. mask.test.mjs 4건 결과.
- 하네스 전문(마지막 1회, 36/36).
