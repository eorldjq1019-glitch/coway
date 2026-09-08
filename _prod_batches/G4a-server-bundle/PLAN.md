---
intent: 서버 번들 dist/index.js가 정적 공개 폴더에 함께 배포된다. esbuild 출력을 dist/server로 분리하고 빌드·하네스·검사 스크립트를 맞춘다 (G4 1/3)
risk: medium
owns:
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/package.json
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/copy-dist.cjs
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/copy-dist.js
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/harness/01-static-guard.mjs
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/check-public-artifacts.mjs
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/vercel.json
verify: cd "C:/Users/cs376/안티그래비티/코웨이/customer-home" && npm run build && node scripts/check-public-artifacts.mjs && npm run harness
attempt: 2
prior_failure:
  - G4 통합본이 5분 타임아웃(제안서 html 이동만 반영됨: client/public → docs/prd). 3개로 나눔. 하네스는 마지막 한 번만
open:
  - none
---

# G4a — 서버 번들 분리 + 보안 헤더

## 사실
- `package.json` build: `vite build && esbuild server/_core/index.ts --platform=node --packages=external --bundle --format=esm --outdir=dist && node copy-dist.cjs && node scripts/build-i18n-shells.mjs`. Vite `outDir`=`dist/public`, `copy-dist.cjs`가 `dist/public/*`→`dist/` 미러링. `scripts/harness/01-static-guard.mjs:71-72`도 esbuild를 `--outdir=dist`로 실행. `copy-dist.js`는 옛 경로를 참조하는 죽은 사본.

## 할 일
1. `package.json`: esbuild `--outdir=dist/server`, `start`: `NODE_ENV=production node dist/server/index.js`.
2. `01-static-guard.mjs:71-72` esbuild 호출도 `--outdir=dist/server`로, 게이트가 `dist/index.js` 존재를 검사하면 `dist/server/index.js`로.
3. `copy-dist.cjs`: `dist/public/*`→`dist/` 미러링은 유지, `dist/server`는 절대 건드리지 않는다는 주석 한 줄. `copy-dist.js` 삭제.
4. `vercel.json` `headers` 추가(전 경로): `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`. 기존 rewrites(G1이 추가한 `/manus-storage/(.*)` 포함) 유지.
5. `scripts/check-public-artifacts.mjs` 신설: `dist/index.js`·`dist/__manus__`·`dist/prd-3d-showroom-x7k9m2v4.html`이 **없고** `dist/server/index.js`·`dist/index.html`이 **있으면** `OK` exit 0, 아니면 항목별 사유 출력 exit 1. (robots/sitemap/manifest 검사는 G4c에서 추가.)

## 하지 말 것
- `client/**`·`server/**`·`vite.config.ts` 수정 금지(G4b·G4c). **200줄 초과 금지**.

## 보고
build 후 `dist/` 최상위 목록 / check 스크립트 출력 / 하네스 마지막 6줄
