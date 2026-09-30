# REPORT_PH2B_DEPTH.md — customer-home 번들 출력 깊이 보존 및 가드 복원

## 1. 개요 및 목적
- customer-home 서버 번들 위치를 `server-dist/server/index.js`로 배치하여 기존 깊이 2(`dist/server/index.js`)를 보존.
- 이를 통해 번들 내부 상대경로 `../../shared/productImageManifest.json` 해석 무결성 확보.
- 01-static-guard.mjs에서 계약 밖으로 추가되었던 vitest `--testTimeout=15000` 플래그 제거 및 원복.

## 2. 변경 파일 요약 (owns 준수)
1. `customer-home/package.json`:
   - `build`: esbuild `--outdir=server-dist/server`
   - `start`: `NODE_ENV=production node server-dist/server/index.js`
2. `customer-home/scripts/harness/01-static-guard.mjs`:
   - esbuild outdir: `--outdir=server-dist/server` (win32, non-win32)
   - vitest: `--testTimeout=15000` 제거, 원래 문구(`npx.cmd vitest run` / `npx vitest run`)로 복원
3. `customer-home/scripts/check-public-artifacts.mjs`:
   - `requiredPaths`: `server-dist/index.js` -> `server-dist/server/index.js`

## 3. 깨뜨려서 확인 (Break-Test) 출력 원문
`customer-home/server-dist/server/index.js`를 임시로 `index.js.bak`으로 변경 후 `check-public-artifacts.mjs` 실행:
```
EXIT_CODE: 1
check-public-artifacts: FAILED
  - [MISSING] server-dist/server/index.js does not exist
```
원복 후 재실행 결과:
```
EXIT_CODE: 0
check-public-artifacts: OK
```

## 4. 경로 해석 증명 (Path Resolution Proof)
`server-dist/server` 기준 `../../shared/productImageManifest.json` 경로 해석:
```javascript
const resolved = path.resolve('server-dist/server', '../../shared/productImageManifest.json');
// Resolved path: C:\Users\cs376\안티그래비티\코웨이\customer-home\shared\productImageManifest.json
// Exists: true
```
파일 존재 검증:
```
$ test -f shared/productImageManifest.json
ExitCode: 0
```

## 5. Verify 명령 실행 원문
실행 명령:
`cd customer-home && rm -rf dist server-dist && npm run build && ls server-dist/server/index.js && test -f shared/productImageManifest.json`

출력:
```
> rental-home-experience@1.0.0 prebuild
> node scripts/build-scene-assets.mjs

✅ [build-scene-assets] Found 0 empty asset(s) -> C:\Users\cs376\안티그래비티\코웨이\customer-home\shared\sceneAssets.generated.json

> rental-home-experience@1.0.0 build
> vite build && esbuild server/_core/index.ts --platform=node --packages=external --bundle --format=esm --outdir=server-dist/server && node copy-dist.cjs && node scripts/build-i18n-shells.mjs && node scripts/build-sitemap.mjs && node scripts/check-public-artifacts.mjs

vite v7.3.6 building client environment for production...
✓ built in 2m 2s

  server-dist\server\index.js  1.0mb

Done in 3682ms
[copy-dist] Mirrored local dist/public to local dist
⚠️  [build-sitemap] SITE_URL / VERCEL_PROJECT_PRODUCTION_URL not set. Skipping sitemap generation.
[build-sitemap] Removed stale dist\sitemap.xml
[build-sitemap] Removed stale dist\public\sitemap.xml
check-public-artifacts: OK

Mode                 LastWriteTime         Length Name
----                 -------------         ------ ----
-a----      2026-09-30     10:34        1092246 index.js

ExitCode: 0
```
