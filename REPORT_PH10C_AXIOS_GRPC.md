# REPORT: PH10c — axios·@grpc/grpc-js 패치 버전 정정 (lockfile 중심)

## 1. 개요 및 변경 내역

- **axios**: `1.19.0` -> `1.20.0` (prototype pollution 권고 패치)
- **@grpc/grpc-js**:
  - `partners-recruiting`: `1.14.4` -> `1.14.5` (인증서 판정 권고 패치, firebase-admin 경로)
  - `customer-home`: `1.9.16` (firebase 경로) 및 `1.14.4` (firebase-admin 경로) -> `1.14.5` 통일 (`overrides` 적용 후 deduped)

---

## 2. 작업 전/후 `npm audit` 취약점 집계 (`metadata.vulnerabilities`)

### Before (작업 전):
- **partners-recruiting**: `{ "info": 0, "low": 1, "moderate": 12, "high": 3, "critical": 1, "total": 17 }`
- **customer-home**: `{ "info": 0, "low": 0, "moderate": 12, "high": 6, "critical": 1, "total": 19 }`

### After (작업 후):
- **partners-recruiting**: `{ "info": 0, "low": 1, "moderate": 12, "high": 1, "critical": 1, "total": 15 }`
  - High 취약점이 3건에서 1건(vite)으로 감소. High+Critical = 2건으로 `audit-baseline.json` 허용치(2건) 완벽 충족.
- **customer-home**: `{ "info": 0, "low": 0, "moderate": 12, "high": 1, "critical": 1, "total": 14 }`
  - High 취약점이 6건에서 1건으로 대폭 감소.
  - 운영 의존성 기준(`--omit=dev --audit-level=high`): High/Critical **0건** (게이트 통과).

---

## 3. 각 앱 `npm ls axios @grpc/grpc-js` 출력 원문

### partners-recruiting:
```
partner-growth-studio@1.0.0 C:\Users\cs376\안티그래비티\코웨이\partners-recruiting
+-- axios@1.20.0
`-- firebase-admin@14.3.0
  `-- @google-cloud/firestore@8.7.1
    `-- google-gax@5.0.8
      `-- @grpc/grpc-js@1.14.5
```

### customer-home:
```
rental-home-experience@1.0.0 C:\Users\cs376\안티그래비티\코웨이\customer-home
+-- axios@1.20.0
+-- firebase-admin@14.3.0
| `-- @google-cloud/firestore@8.7.1
|   `-- google-gax@5.0.8
|     `-- @grpc/grpc-js@1.14.5 deduped
`-- firebase@12.18.0
  `-- @firebase/firestore@4.17.1
    `-- @grpc/grpc-js@1.14.5
```

---

## 4. `git diff --stat` 및 버전 변경 패키지 목록

### `git diff --stat -- customer-home/package.json customer-home/package-lock.json partners-recruiting/package.json partners-recruiting/package-lock.json`
```
 customer-home/package-lock.json       | 51 ++++++++++++++++++-----------------
 customer-home/package.json            |  3 +++
 partners-recruiting/package-lock.json | 12 ++++-----
 3 files changed, 36 insertions(+), 30 deletions(-)
```

### customer-home `package.json` diff:
```diff
@@ -104,6 +104,9 @@
     "vite": "^7.1.7",
     "vitest": "^2.1.4"
   },
+  "overrides": {
+    "@grpc/grpc-js": "^1.14.5"
+  },
   "lint-staged": {
     "*.{ts,tsx}": [
       "prettier --write",
```

### 버전이 변경된 패키지 상세 목록:

1. **partners-recruiting**:
   - `node_modules/@grpc/grpc-js`: `1.14.4` -> `1.14.5`
   - `node_modules/axios`: `1.19.0` -> `1.20.0`
   - 그 외 변경된 패키지: **없음 (None)**

2. **customer-home**:
   - `node_modules/axios`: `1.19.0` -> `1.20.0`
   - `node_modules/@grpc/grpc-js`: `1.9.16` -> `1.14.5` (최상위 단일 인스턴스로 통합)
   - `node_modules/@grpc/grpc-js/node_modules/@grpc/proto-loader`: `0.8.1` 추가 (`@grpc/grpc-js@1.14.5`의 필수 의존성)
   - `node_modules/@js-sdsl/ordered-map`: `4.4.2` (`optional: true` 제거, `@grpc/grpc-js@1.14.5`의 필수 의존성으로 전환)
   - `node_modules/firebase-admin/node_modules/@grpc/grpc-js`: 제거 (최상위 `1.14.5`로 deduped)
   - 그 외 변경된 패키지: **없음 (None, axios 및 @grpc/grpc-js 직간접 의존성 외 다른 패키지 일체 미변경)**

---

## 5. Verify 명령 1회 실행 결과

### 실행 명령:
```bash
cd customer-home && npm audit --omit=dev --audit-level=high && npx tsc --noEmit && cd ../partners-recruiting && npx tsc --noEmit && npm ls @grpc/grpc-js axios
```

### Exit Code:
`0` (PASS)

### 출력 원문:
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
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
partner-growth-studio@1.0.0 C:\Users\cs376\안티그래비티\코웨이\partners-recruiting
+-- axios@1.20.0
`-- firebase-admin@14.3.0
  `-- @google-cloud/firestore@8.7.1
    `-- google-gax@5.0.8
      `-- @grpc/grpc-js@1.14.5
```
