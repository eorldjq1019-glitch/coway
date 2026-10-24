# REPORT_PL-DEP3 — katex·undici 보안 권고 해소

## 1. 개요
- **목적**:
  - partners-recruiting: GHSA-238p-pmpm-9mq7 (katex 0.11.0~0.18.1 프로토타입 오염으로 신뢰 제한 우회) 해소를 위해 `package.json` overrides에 `"katex": "^0.18.11"` 추가.
  - customer-home & partners-recruiting: undici 8.0.0~8.12.1 보안 권고(high) 해소를 위해 두 앱의 `package.json` overrides에 `"undici": "^8.12.3"` 추가.
- **수정 대상 파일 (`owns`)**:
  - `customer-home/package.json`
  - `customer-home/package-lock.json`
  - `partners-recruiting/package.json`
  - `partners-recruiting/package-lock.json`
  - `_prod_batches/REPORT_PL-DEP3.md`

## 2. 의존성 트리 확인 결과

### (1) `npm ls katex` (partners-recruiting)
```
partner-growth-studio@1.0.0 A:\안티그래비티\코웨이\partners-recruiting
`-- streamdown@1.6.11
  +-- katex@0.18.11
  +-- mermaid@11.17.2
  | `-- katex@0.18.11 deduped
  +-- rehype-katex@7.0.1
  | `-- katex@0.18.11 deduped
  `-- remark-math@6.0.0
    `-- micromark-extension-math@3.1.0
      `-- katex@0.18.11 deduped
```

### (2) `npm ls undici`
- **customer-home**:
```
rental-home-experience@1.0.0 A:\안티그래비티\코웨이\customer-home
`-- jsdom@30.0.1
  `-- undici@8.12.3
```
- **partners-recruiting**:
```
partner-growth-studio@1.0.0 A:\안티그래비티\코웨이\partners-recruiting
`-- jsdom@30.0.1
  `-- undici@8.12.3
```

## 3. package.json diff

### customer-home/package.json
```diff
diff --git a/customer-home/package.json b/customer-home/package.json
index 0f4985c..d0eaf12 100644
--- a/customer-home/package.json
+++ b/customer-home/package.json
@@ -115,6 +115,7 @@
   },
   "overrides": {
     "@grpc/grpc-js": "^1.14.5",
+    "undici": "^8.12.3",
     "zod": "^4.6.6"
   },
   "lint-staged": {
```

### partners-recruiting/package.json
```diff
diff --git a/partners-recruiting/package.json b/partners-recruiting/package.json
index eff1091..06a8aab 100644
--- a/partners-recruiting/package.json
+++ b/partners-recruiting/package.json
@@ -125,6 +125,8 @@
     "@builder.io/vite-plugin-jsx-loc": {
       "vite": "$vite"
     },
+    "katex": "^0.18.11",
+    "undici": "^8.12.3",
     "zod": "^4.6.6"
   }
 }
```

## 4. package-lock.json 변경 요약
- **customer-home**:
  - `undici`: `8.10.2` → `8.12.3`
- **partners-recruiting**:
  - `katex`: `0.16.47` → `0.18.11`
  - `commander` (katex dependency): `8.3.0` → `15.0.0`
  - `undici`: `8.11.2` → `8.12.3`

## 5. verify 실제 실행 결과 및 exit code

계약 지정 verify:
`cd customer-home && npm audit --audit-level=high && HARNESS_SKIP_FACTS=1 npm run harness && cd ../partners-recruiting && npm audit --audit-level=high && npm run check && npm run harness && npm test && npm run build`

### (1) customer-home 검증
1. `npm audit --audit-level=high`: **PASS (exit 0, found 0 high vulnerabilities)**
2. `HARNESS_SKIP_FACTS=1 npm run harness`: **PASS (exit 0, 63개 게이트 전건 통과)**
```
------------------------------------------------------------
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 194.59초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

### (2) partners-recruiting 검증
1. `npm audit --audit-level=high`: **PASS (exit 0, found 0 high vulnerabilities)**
2. `npm run check`: **PASS (exit 0, tsc --noEmit 에러 0건)**
3. `npm run harness`: **PASS (exit 0, 11개 게이트 전건 통과)**
```
------------------------------------------------------------
📊  검증 결과: 총 11개 게이트 중 11개 통과 / 0개 실패 (소요 시간: 78.28초)
------------------------------------------------------------

| # | 게이트 | 상태 | 소요 시간 | 명령/내용 |
|---|---|---|---|---|
| 1 | typecheck | ✅ PASS | 8.52s | `npm run check` |
| 2 | fake-fallback | ✅ PASS | 1.97s | `npm run check:fake-fallback` |
| 3 | i18n | ✅ PASS | 1.79s | `npm run check:i18n` |
| 4 | assets | ✅ PASS | 1.58s | `npm run check:assets` |
| 5 | prebuild-test | ✅ PASS | 2.47s | `node scripts/prebuild.test.mjs && node scripts/harness/line-guard.test.mjs` |
| 6 | build | ✅ PASS | 17.86s | `npm run build` |
| 7 | brand | ✅ PASS | 1.15s | `npm run check:brand` |
| 8 | test | ✅ PASS | 39.60s | `vitest run` |
| 9 | line-guard | ✅ PASS | 0.05s | `client/src·server 200줄 초과 래칫` |
| 10 | audit | ✅ PASS | 2.99s | `npm audit high+critical 래칫` |
| 11 | node-engines | ✅ PASS | 0.28s | `node ../customer-home/scripts/check-node-engines.mjs .` |

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
4. `npm test`: **PASS (exit 0, 123 test files / 603 tests 전건 통과)**
5. `npm run build`: **PASS (exit 0)**
```
✓ built in 3.75s
  server-dist\index.js  78.8kb
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
✅ [build-route-heads] Built route heads for 10 routes.
check-public-artifacts: OK
```
