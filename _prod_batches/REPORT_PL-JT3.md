# REPORT: PL-JT3 — follow-redirects 1.16.2 (잠금파일만)

## 1. 수정한 파일 목록 (owns 대조)
- `customer-home/package-lock.json` (owns 일치)
- `partners-recruiting/package-lock.json` (owns 일치)
- `_prod_batches/REPORT_PL-JT3.md` (신규 작성, owns 일치)

### 잠금파일 변경 diff 원문
```diff
diff --git a/customer-home/package-lock.json b/customer-home/package-lock.json
index 373b722..4395840 100644
--- a/customer-home/package-lock.json
+++ b/customer-home/package-lock.json
@@ -8012,9 +8012,9 @@
       }
     },
     "node_modules/follow-redirects": {
-      "version": "1.16.1",
-      "resolved": "https://registry.npmjs.org/follow-redirects/-/follow-redirects-1.16.1.tgz",
-      "integrity": "sha512-FNvFGzoMLWmE6Yj9spb/zjd7yiNCHiAW9/Tg9CXrQ8wuu32HtlJOwWO11OJafl5FfY3DxTdQ0vj42zU1kvv5jg==",
+      "version": "1.16.2",
+      "resolved": "https://registry.npmjs.org/follow-redirects/-/follow-redirects-1.16.2.tgz",
+      "integrity": "sha512-/kVP2U8z596Ia0gwFrwyIeo74ta5aVmSeU1FfAUMAmcEP5EP7zydmag3SLiN64NaRKef3lxsq7i/g7ltJQDGow==",
       "funding": [
         {
           "type": "individual",
diff --git a/partners-recruiting/package-lock.json b/partners-recruiting/package-lock.json
index 09e6e77..a0e9fd3 100644
--- a/partners-recruiting/package-lock.json
+++ b/partners-recruiting/package-lock.json
@@ -7988,9 +7988,9 @@
       }
     },
     "node_modules/follow-redirects": {
-      "version": "1.16.1",
-      "resolved": "https://registry.npmjs.org/follow-redirects/-/follow-redirects-1.16.1.tgz",
-      "integrity": "sha512-FNvFGzoMLWmE6Yj9spb/zjd7yiNCHiAW9/Tg9CXrQ8wuu32HtlJOwWO11OJafl5FfY3DxTdQ0vj42zU1kvv5jg==",
+      "version": "1.16.2",
+      "resolved": "https://registry.npmjs.org/follow-redirects/-/follow-redirects-1.16.2.tgz",
+      "integrity": "sha512-/kVP2U8z596Ia0gwFrwyIeo74ta5aVmSeU1FfAUMAmcEP5EP7zydmag3SLiN64NaRKef3lxsq7i/g7ltJQDGow==",
       "funding": [
         {
           "type": "individual",
```

## 2. verify 명령 실제 실행 결과 (exit code: 0)
명령: `cd partners-recruiting && npm audit --omit=dev --audit-level=high --package-lock-only && cd ../customer-home && npm audit --omit=dev --audit-level=high --package-lock-only`

```
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
# npm audit report

glob  3.0.0 - 14.0.1
Severity: moderate
Glob: AbortSignal cancellation bypass allows post-timeout filesystem traversal - https://github.com/advisories/GHSA-3g3m-2fjr-6pw4
Depends on vulnerable versions of minimatch
fix available via `npm audit fix`
node_modules/glob
  rimraf  >=4.2.0
  Depends on vulnerable versions of glob
  node_modules/rimraf
    gaxios  7.1.3
    Depends on vulnerable versions of rimraf
    node_modules/@google-cloud/firestore-api/node_modules/gcp-metadata/node_modules/gaxios
      gcp-metadata  8.1.3 - 8.1.4
      Depends on vulnerable versions of gaxios
      node_modules/@google-cloud/firestore-api/node_modules/gcp-metadata
    google-gax  5.0.5 - 5.0.8
    Depends on vulnerable versions of rimraf
    node_modules/@google-cloud/firestore-api/node_modules/google-gax

minimatch  <11.0.1
Severity: moderate
minimatch has potential denial of service via globparts amplification - https://github.com/advisories/GHSA-g3hv-75wg-m249
fix available via `npm audit fix`
node_modules/minimatch

qs  6.7.0 - 6.16.0
Severity: moderate
qs : qs.stringify with arrayFormat 'comma' throws an uncaught TypeError on array elements carrying a non-callable own toString (DoS) - https://github.com/advisories/GHSA-6pq8-jhm2-2vcw
fix available via `npm audit fix`
node_modules/qs

7 moderate severity vulnerabilities

To address all issues, run:
  npm audit fix
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
# npm audit report

glob  3.0.0 - 14.0.1
Severity: moderate
Glob: AbortSignal cancellation bypass allows post-timeout filesystem traversal - https://github.com/advisories/GHSA-3g3m-2fjr-6pw4
Depends on vulnerable versions of minimatch
fix available via `npm audit fix`
node_modules/glob
  rimraf  >=4.2.0
  Depends on vulnerable versions of glob
  node_modules/rimraf
    gaxios  7.1.3
    Depends on vulnerable versions of rimraf
    node_modules/@google-cloud/firestore-api/node_modules/gcp-metadata/node_modules/gaxios
      gcp-metadata  8.1.3 - 8.1.4
      Depends on vulnerable versions of gaxios
      node_modules/@google-cloud/firestore-api/node_modules/gcp-metadata
    google-gax  5.0.5 - 5.0.8
    Depends on vulnerable versions of rimraf
    node_modules/@google-cloud/firestore-api/node_modules/google-gax

minimatch  <11.0.1
Severity: moderate
minimatch has potential denial of service via globparts amplification - https://github.com/advisories/GHSA-g3hv-75wg-m249
fix available via `npm audit fix`
node_modules/minimatch

qs  6.7.0 - 6.16.0
Severity: moderate
qs : qs.stringify with arrayFormat 'comma' throws an uncaught TypeError on array elements carrying a non-callable own toString (DoS) - https://github.com/advisories/GHSA-6pq8-jhm2-2vcw
fix available via `npm audit fix`
node_modules/qs

7 moderate severity vulnerabilities

To address all issues, run:
  npm audit fix
```

## 3. 처리하지 못한 항목
- 없음 (100% 완료)

## 4. 범위 밖이라 안 고친 발견 사항
- `customer-home` 및 `partners-recruiting` 의 moderate severity 취약점(glob, minimatch, qs 등)은 계약상 대상 외이므로 건드리지 않음.
- 커밋 해시: `dc88209` (`fix(coway): PL-JT3 follow-redirects 1.16.2 잠금파일 갱신(GHSA-mrwp-f3q8-3g9p)`)
