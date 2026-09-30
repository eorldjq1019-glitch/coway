# REPORT: PH10b — brace-expansion high 권고 정정 (두 앱 lockfile)

## 1. customer-home: `npm update brace-expansion` 및 `npm ls brace-expansion`

### `npm update brace-expansion` 실행 결과:
```
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

removed 36 packages, changed 3 packages, and audited 735 packages in 4s

133 packages are looking for funding
  run `npm fund` for details

14 vulnerabilities (12 moderate, 1 high, 1 critical)

To address issues that do not require attention, run:
  npm audit fix

To address all issues (including breaking changes), run:
  npm audit fix --force

Run `npm audit` for details.
```

### `npm ls brace-expansion` 실행 결과:
```
rental-home-experience@1.0.0 C:\Users\cs376\안티그래비티\코웨이\customer-home
`-- firebase-admin@14.3.0
  `-- @google-cloud/firestore@8.7.1
    `-- google-gax@5.0.8
      `-- rimraf@5.0.10
        `-- glob@10.5.0
          `-- minimatch@9.0.9
            `-- brace-expansion@2.1.7
```

---

## 2. partners-recruiting: `npm update brace-expansion` 및 `npm ls brace-expansion`

### `npm update brace-expansion` 실행 결과:
```
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

changed 1 package, and audited 925 packages in 2s

217 packages are looking for funding
  run `npm fund` for details

14 vulnerabilities (12 moderate, 1 high, 1 critical)

To address issues that do not require attention, run:
  npm audit fix

To address all issues (including breaking changes), run:
  npm audit fix --force

Run `npm audit` for details.
```

### `npm ls brace-expansion` 실행 결과:
```
partner-growth-studio@1.0.0 C:\Users\cs376\안티그래비티\코웨이\partners-recruiting
`-- firebase-admin@14.3.0
  `-- @google-cloud/firestore@8.7.1
    `-- google-gax@5.0.8
      `-- rimraf@5.0.10
        `-- glob@10.5.0
          `-- minimatch@9.0.9
            `-- brace-expansion@2.1.7
```

---

## 3. `git diff --stat -- customer-home/package.json partners-recruiting/package.json`

```
(출력 없음 - 두 파일 모두 변경사항 없음)
```

---

## 4. customer-home: `npm audit --omit=dev --audit-level=high` (Exit Code 0)

```
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
# npm audit report

qs  2.2.5 - 6.15.3
Severity: moderate
qs array-limit bypass via bracket-key comma parsing - https://github.com/advisories/GHSA-x5fp-wj9c-mxmx
qs: Denial of Service via Attacker Controlled isBuffer - https://github.com/advisories/GHSA-4mjr-xmp4-gh2g
fix available via `npm audit fix`
node_modules/qs
  body-parser  1.20.5 - 1.20.6
  Depends on vulnerable versions of qs
  node_modules/body-parser
  express  4.22.2
  Depends on vulnerable versions of qs
  node_modules/express

uuid  <11.1.1
Severity: moderate
uuid: Missing buffer bounds check in v3/v5/v6 when buf is provided - https://github.com/advisories/GHSA-w5hq-g745-h8pq
fix available via `npm audit fix`
node_modules/gaxios/node_modules/uuid
node_modules/teeny-request/node_modules/uuid
  gaxios  6.4.0 - 6.7.1
  Depends on vulnerable versions of uuid
  node_modules/gaxios
  teeny-request  3.9.1 - 9.0.0
  Depends on vulnerable versions of uuid
  node_modules/teeny-request
    @google-cloud/storage  2.2.0 - 2.5.0 || 5.19.0 - 8.0.0
    Depends on vulnerable versions of retry-request
    Depends on vulnerable versions of teeny-request
    node_modules/@google-cloud/storage
      firebase-admin  7.0.0 - 8.2.0 || 11.0.0 - 14.3.0
      Depends on vulnerable versions of @google-cloud/storage
      node_modules/firebase-admin
    retry-request  7.0.0 - 7.0.2
    Depends on vulnerable versions of teeny-request
    node_modules/retry-request

9 moderate severity vulnerabilities

To address all issues, run:
  npm audit fix
```

---

## 5. partners-recruiting: `npm run harness` (Exit Code 0)

```
> partner-growth-studio@1.0.0 harness
> node scripts/harness.mjs


============================================================
🛡️  [PARTNERS PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ✅ PASS : 1. typecheck (7.50s)
  ✅ PASS : 2. fake-fallback (0.77s)
  ✅ PASS : 3. i18n (0.79s)
  ✅ PASS : 4. assets (0.61s)
  ✅ PASS : 5. prebuild-test (0.97s)
  ✅ PASS : 6. build (7.47s)
  ✅ PASS : 7. brand (0.60s)
  ✅ PASS : 8. test (14.49s)
  ✅ PASS : 9. line-guard (0.07s) - 200줄 초과 파일 10개 / baseline 10개 이하 준수
  ✅ PASS : 10. audit (1.82s) - high 1건, critical 1건 (총 2건 / baseline 2건 이하 준수)

------------------------------------------------------------
📊  검증 결과: 총 10개 게이트 중 10개 통과 / 0개 실패 (소요 시간: 35.11초)
------------------------------------------------------------

| # | 게이트 | 상태 | 소요 시간 | 명령/내용 |
|---|---|---|---|---|
| 1 | typecheck | ✅ PASS | 7.50s | `npm run check` |
| 2 | fake-fallback | ✅ PASS | 0.77s | `npm run check:fake-fallback` |
| 3 | i18n | ✅ PASS | 0.79s | `npm run check:i18n` |
| 4 | assets | ✅ PASS | 0.61s | `npm run check:assets` |
| 5 | prebuild-test | ✅ PASS | 0.97s | `node scripts/prebuild.test.mjs` |
| 6 | build | ✅ PASS | 7.47s | `npm run build` |
| 7 | brand | ✅ PASS | 0.60s | `npm run check:brand` |
| 8 | test | ✅ PASS | 14.49s | `vitest run` |
| 9 | line-guard | ✅ PASS | 0.07s | `client/src·server 200줄 초과 래칫` |
| 10 | audit | ✅ PASS | 1.82s | `npm audit high+critical 래칫` |

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 6. lockfile 변경 사항 및 customer-home 제거 패키지 목록

### `git diff --stat -- customer-home/package-lock.json partners-recruiting/package-lock.json`
```
 customer-home/package-lock.json       | 463 +---------------------------------
 partners-recruiting/package-lock.json |   6 +-
 2 files changed, 10 insertions(+), 459 deletions(-)
```

### customer-home lockfile 제거 패키지 목록 (`git diff -- customer-home/package-lock.json | Select-String '^-.*"node_modules/'`):
```
-    "node_modules/@apm-js-collab/code-transformer": {
-    "node_modules/@apm-js-collab/code-transformer-bundler-plugins": {
-    "node_modules/@apm-js-collab/code-transformer-bundler-plugins/node_modules/es-module-lexer": {
-    "node_modules/@apm-js-collab/tracing-hooks": {
-    "node_modules/@opentelemetry/api-logs": {
-    "node_modules/@opentelemetry/core": {
-    "node_modules/@opentelemetry/instrumentation": {
-    "node_modules/@opentelemetry/resources": {
-    "node_modules/@opentelemetry/sdk-trace": {
-    "node_modules/@opentelemetry/sdk-trace-base": {
-    "node_modules/@opentelemetry/semantic-conventions": {
-    "node_modules/@sentry/browser": {
-    "node_modules/@sentry/browser-utils": {
-    "node_modules/@sentry/conventions": {
-    "node_modules/@sentry/core": {
-    "node_modules/@sentry/feedback": {
-    "node_modules/@sentry/node": {
-    "node_modules/@sentry/node-core": {
-    "node_modules/@sentry/opentelemetry": {
-    "node_modules/@sentry/react": {
-    "node_modules/@sentry/replay": {
-    "node_modules/@sentry/replay-canvas": {
-    "node_modules/@sentry/server-utils": {
-    "node_modules/astring": {
-    "node_modules/cjs-module-lexer": {
-    "node_modules/esquery": {
-    "node_modules/estraverse": {
-    "node_modules/import-in-the-middle": {
-    "node_modules/import-in-the-middle/node_modules/es-module-lexer": {
-    "node_modules/meriyah": {
-    "node_modules/module-details-from-path": {
-    "node_modules/require-in-the-middle": {
-    "node_modules/semifies": {
-    "node_modules/source-map": {
```

---

## 7. `verify` 명령 실행 결과

명령: `cmd /c "cd customer-home && npm audit --omit=dev --audit-level=high && cd ../partners-recruiting && npm run harness"`
Exit code: 0

- customer-home: `npm audit --omit=dev --audit-level=high` → Exit code 0 (high 0건)
- partners-recruiting: `npm run harness` → Exit code 0 (10/10 PASS)
