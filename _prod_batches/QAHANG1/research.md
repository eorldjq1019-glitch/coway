# QAHANG1 조사 산출물 (research.md)

기준 커밋: 2098a54 (레인 A:/lanes/coway-qahang1, 브랜치 lane/coway-qahang1)

## 근본원인 (§A 관리자 QA 무한 대기)
- customer-home/scripts/admin-qa/auth.mjs:124-134 가 페이지 안에서 `indexedDB.open("firebaseLocalStorageDb")`(버전·onupgradeneeded 없음) 후 :128 `db.transaction("firebaseLocalStorage", "readwrite")` 를 onsuccess 처리기 안에서 부른다.
- Firebase SDK 는 동적 import 로만 뜬다. :100 의 500ms 안에 SDK 가 DB 를 만들지 않으면, 우리 open 이 저장소 없는 v1 DB 를 만들고 :128 이 NotFoundError 를 처리기 안에서 던진다. 브라우저는 처리기 예외를 window 오류로만 보내므로 Promise 가 정착하지 않고, `page.evaluate`(제한 시간 없음)가 영원히 기다린다. 닫지 않은 연결은 SDK 가 저장소 없는 DB 를 지우고 다시 만드는 것도 막는다.
- 형제 결함: scenarios/routes-all.mjs:45-67 fetchRole, trpc-client.mjs:14-31 getAuthTokenInfo 가 같은 패턴(저장소 없으면 처리기 안 예외 → 미정착, close 없음).
- 맞는 예: scripts/admin-qa/live-auth.mjs:112-130 (onupgradeneeded 로 `fbase_key` 저장소 생성 + 처리기 안 try/catch). 이 파일은 이번 계약에서 건드리지 않는다.

## 근본원인 (§B QA 신선도 범위)
- customer-home/scripts/qa-commit.mjs:21-24 `isCodePath` 가 client|server|shared|scripts 아래 모든 파일을 코드로 본다 → 단위 시험 파일·check-*.mjs 게이트만 바뀌어도 6개 QA 게이트가 관리자 QA(20~60분) 재실행을 요구.
- 제외해도 되는 근거: 단위 시험(`*.test.*`·`*.spec.*`)은 관리자 QA 실행이 돌리지 않는다. 단 `*.integration.test.*` 는 QA `--integration` 이 `test:integration` 으로 돌려 facts.integration 에 담으므로(admin-qa/run-inside.mjs:174 → check-integration.mjs:124) 계속 코드. scripts 바로 밑 check-*.mjs 는 QA 결과를 판정만 하고 QA 실행이 import 하지 않는다(admin-qa 안 import 0건 확인). scripts/admin-qa/check-integration.mjs 는 QA 실행 중에 돌므로 계속 코드.
- vercel.json 은 지금도 코드 경로가 아니다(로컬 QA 는 shared/csp.ts 를 쓴다). 이번 계약은 바꾸지 않는다.

## ① 고칠 곳 — 파일:줄 + 지금 글자
| 파일:줄 | 지금 글자(파일 안 등장 횟수) | 바꿀 것 한 줄 |
|---|---|---|
| customer-home/scripts/admin-qa/auth.mjs:7 | `import { RELOGIN_SETTLE_MS } from "./authRetry.mjs";` (1회) | 다음 줄에 idb-auth.mjs import |
| customer-home/scripts/admin-qa/auth.mjs:101-137 | `await page.evaluate(` (1회) ~ `{ apiKey, uid, email, idToken: rest.idToken, refreshToken: rest.refreshToken }` (1회) | 레코드는 Node 에서 만들고 evaluateWithTimeout(putAuthRecordInPage) |
| customer-home/scripts/admin-qa/trpc-client.mjs:3 | `import { isUnauthed, RELOGIN_SETTLE_MS as DEFAULT_SETTLE_MS } from "./authRetry.mjs";` (1회) | 다음 줄에 idb-auth.mjs import |
| customer-home/scripts/admin-qa/trpc-client.mjs:15-31 | `const result = await page.evaluate(async () => {` (1회) | evaluateWithTimeout(readAuthTokenInPage) 한 줄 |
| customer-home/scripts/admin-qa/scenarios/routes-all.mjs:4 | `import { SEL } from "../selectors.mjs";` (1회) | 다음 줄에 ../idb-auth.mjs import |
| customer-home/scripts/admin-qa/scenarios/routes-all.mjs:45-67 | `async function fetchRole(page) {` (1회) | readAuthTokenInPage + auth.me 조회를 각각 evaluateWithTimeout |
| customer-home/scripts/qa-commit.mjs:21-24 | `export function isCodePath(filePath) {` (1회) | 단위 시험·scripts/check-*.mjs 제외 |
| (새 파일) customer-home/scripts/admin-qa/idb-auth.mjs | — | putAuthRecordInPage·readAuthTokenInPage·evaluateWithTimeout |

줄 수: trpc-client.mjs 지금 200줄(상한) → 공용 파일로 빼서 줄어든다. auth.mjs 158, routes-all.mjs 173.

## ② 영향 범위 — 명령과 결과
- 명령: `grep -rln "firebaseLocalStorageDb\|isCodePath\|isFactsCurrent" customer-home/scripts customer-home/client/src customer-home/server customer-home/shared partners-recruiting/server partners-recruiting/client`
- 결과 파일(전부): customer-home/scripts/admin-qa/auth.mjs, customer-home/scripts/admin-qa/live-auth.mjs, customer-home/scripts/admin-qa/README.md, customer-home/scripts/admin-qa/scenarios/routes-all.mjs, customer-home/scripts/admin-qa/trpc-client.mjs, customer-home/scripts/check-admin-live.mjs, customer-home/scripts/check-admin-live.test.mjs, customer-home/scripts/check-admin-qa.mjs, customer-home/scripts/check-partners-ux.mjs, customer-home/scripts/check-public-ux.mjs, customer-home/scripts/check-read-budget.mjs, customer-home/scripts/check-role-ux.mjs, customer-home/scripts/qa-commit.mjs, customer-home/scripts/qa-commit.test.mjs
- owns: auth.mjs, trpc-client.mjs, scenarios/routes-all.mjs, qa-commit.mjs, qa-commit.test.mjs (+ 새 idb-auth.mjs·idb-auth.test.mjs)
- 금지에 이름으로: live-auth.mjs, README.md, check-admin-live.mjs, check-admin-live.test.mjs, check-admin-qa.mjs, check-partners-ux.mjs, check-public-ux.mjs, check-read-budget.mjs, check-role-ux.mjs
- 시험 모의 함정: ux-sweep-roles.test.mjs:120-126·:393-402·:466-480 의 가짜 page.evaluate 는 인자 없는 호출 또는 함수 글자에 `firebaseLocalStorage` 가 있으면 `{ token, expirationTime }` 를 돌려준다. trpc-client.test.mjs:36-38·:90 은 인자 없는 호출에 문자열 토큰을 돌려준다 → readAuthTokenInPage 는 `{ token, expirationTime }` 모양을 지키고, getAuthTokenInfo 는 인자 undefined 로 부르고 문자열 호환 분기(trpc-client.mjs:33-36)를 유지해야 기존 시험이 그대로 통과한다.

## ③ HEAD verify
- 명령: `cd customer-home && npx vitest run scripts/qa-commit.test.mjs scripts/admin-qa/trpc-client.test.mjs scripts/admin-qa/ux-sweep-roles.test.mjs && node scripts/admin-qa/auth.mjs --selftest` (HEAD 2098a548, 새 시험 파일 idb-auth.test.mjs 는 아직 없어 제외)
- 결과: exit 0, 고정형 노트북(host fixed) 35초, 마지막 줄 `✅ [auth] selftest passed`, 로그 A:/lanes/_rv/coway-2098a548-20261126_1202.log
