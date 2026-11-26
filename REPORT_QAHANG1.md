# REPORT_QAHANG1

## 1. 수정·신규 파일 목록 (`owns` 범위 내)
- `customer-home/scripts/admin-qa/idb-auth.mjs` (신규, 83줄 — 200줄 이하)
- `customer-home/scripts/admin-qa/idb-auth.test.mjs` (신규, 128줄 — 200줄 이하)
- `customer-home/scripts/admin-qa/auth.mjs` (수정, 148줄 — 150줄 이하)
- `customer-home/scripts/admin-qa/trpc-client.mjs` (수정, 186줄 — 190줄 이하)
- `customer-home/scripts/admin-qa/scenarios/routes-all.mjs` (수정, 170줄 — 175줄 이하)
- `customer-home/scripts/qa-commit.mjs` (수정, 66줄)
- `customer-home/scripts/qa-commit.test.mjs` (수정, 141줄)

## 2. `verify` 실행 결과
```
Set-Location customer-home; npx vitest run scripts/admin-qa/idb-auth.test.mjs scripts/qa-commit.test.mjs scripts/admin-qa/trpc-client.test.mjs scripts/admin-qa/ux-sweep-roles.test.mjs scripts/check-admin-live.test.mjs
Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'vite' imported from C:\Users\cs376\AppData\Local\npm-cache\_npx\69c381f8ad94b576\node_modules\vitest\dist\chunks\nativeModuleRunner.9xPIMzi7.js (exit code 1)

node scripts/admin-qa/auth.mjs --selftest
Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'firebase-admin' imported from C:\agy-lanes\QAHANG1\customer-home\scripts\admin-qa\auth.mjs (exit code 1)
```
이 레인 워크스페이스(`C:\agy-lanes\QAHANG1\customer-home`)에 `node_modules`가 없어 `vitest` 및 `firebase-admin` 의존성 해석에 실패했습니다.

## 3. 커밋 상태
커밋은 도구가 함
