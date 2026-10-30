# REPORT: PL-MP2 — 세컨드잡 Meta 픽셀 ID 교체

## 1. 수정한 파일 목록 (owns 대조)
- `partners-recruiting/client/public/meta-pixel-init.js` (line 24)
- `partners-recruiting/client/index.html` (line 99)
- `_prod_batches/REPORT_PL-MP2.md`

## 2. 바꾼 줄 및 변경 내용
### `partners-recruiting/client/public/meta-pixel-init.js`
```diff
-  fbq("init", "1637086887909055");
+  fbq("init", "1421212916308337");
```

### `partners-recruiting/client/index.html`
```diff
-    <noscript><img height="1" width="1" style="display:none" src="https://www.facebook.com/tr?id=1637086887909055&ev=PageView&noscript=1" alt="" /></noscript>
+    <noscript><img height="1" width="1" style="display:none" src="https://www.facebook.com/tr?id=1421212916308337&ev=PageView&noscript=1" alt="" /></noscript>
```

## 3. grep 결과
- `git grep -n "1637086887909055" partners-recruiting`: 0건 (exit code 1)
- `git grep -n "1421212916308337" partners-recruiting/client`: 2건 (exit code 0)
```
partners-recruiting/client/index.html:99:    <noscript><img height="1" width="1" style="display:none" src="https://www.facebook.com/tr?id=1421212916308337&ev=PageView&noscript=1" alt="" /></noscript>
partners-recruiting/client/public/meta-pixel-init.js:24:  fbq("init", "1421212916308337");
```

## 4. verify 실행 결과 (exit code 0)
끝 20줄:
```
Test Files  131 passed (131)
      Tests  637 passed (637)
   Start at  20:46:24
   Duration  26.63s (transform 10.39s, setup 1.98s, import 161.61s, tests 20.90s, environment 128.60s)

> partner-growth-studio@1.0.0 prebuild
> node scripts/copy-shared.mjs && node scripts/copy-fonts.mjs

✅ Copied productImageManifest.json to partners-recruiting/shared
✅ Copied PretendardVariable.woff2 to client/public/fonts
✅ Copied plus-jakarta-sans-latin-600-normal.woff2 to client/public/fonts

> partner-growth-studio@1.0.0 build
> vite build && esbuild server/_core/index.ts --platform=node --packages=external --bundle --format=esm --outdir=server-dist && node copy-dist.cjs && node scripts/build-jsonld.mjs && node scripts/build-route-heads.mjs && node scripts/check-public-artifacts.mjs

vite v7.3.6 building client environment for production...
transforming...
✓ 2527 modules transformed.
rendering chunks...
computing gzip size...
✓ built in 4.47s

  server-dist\index.js  80.2kb

Done in 16ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
✅ [build-route-heads] Built route heads for 10 routes.
check-public-artifacts: OK
```

## 5. 미처리 항목
- 없음 (100% 완료)
