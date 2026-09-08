---
intent: 서버 번들·내부 제안서·디버그 수집기·중복 이미지가 정적 공개 폴더로 배포되고, og/hreflang이 코웨이 본사 도메인을 가리키며, robots·sitemap·favicon·manifest가 없다. 공개 산출물을 정리하고 SEO 메타를 실제 배포 URL 기준으로 만든다
risk: medium
owns:
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/package.json
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/copy-dist.cjs
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/copy-dist.js
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/vercel.json
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/index.html
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/robots.txt
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/favicon.svg
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/manifest.webmanifest
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/__manus__/**
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/manus-storage/**
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/products/**
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/prd-3d-showroom-x7k9m2v4.html
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/docs/prd/**
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/build-i18n-shells.mjs
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/build-sitemap.mjs
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/check-public-artifacts.mjs
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/harness/01-static-guard.mjs
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/lib/i18n/seoMeta.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/lib/siteUrl.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/vite.config.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/vite/siteUrlPlugin.ts
verify: cd "C:/Users/cs376/안티그래비티/코웨이/customer-home" && npm run harness && npm run build && node scripts/check-public-artifacts.mjs
attempt: 1
prior_failure:
  - none
open:
  - 실 배포 도메인은 미정(회사가 나중에 부여). 지금은 Vercel 기본 URL을 빌드 시 자동으로 쓴다
---

# G4 — 공개 산출물·SEO 위생

> **실행 순서: G1 완료 후**(`vercel.json`을 G1이 먼저 수정). 시작 전 `git log -1 -- api/index.ts`로 G1 커밋 확인 후 보고에 기록.

## 사실(직접 확인함)
- `package.json` build: `vite build && esbuild server/_core/index.ts ... --outdir=dist && node copy-dist.cjs && node scripts/build-i18n-shells.mjs`. Vite `outDir`은 `dist/public`, `copy-dist.cjs`가 `dist/public/*`를 `dist/`로 미러링. `vercel.json` `outputDirectory: "dist"` → `dist/index.js`(서버 번들 277KB)가 정적 공개됨. **하네스 `scripts/harness/01-static-guard.mjs:71-72`도 esbuild를 `--outdir=dist`로 직접 실행**한다.
- `client/public/`에 `prd-3d-showroom-x7k9m2v4.html`(103KB 내부 제안서), `__manus__/debug-collector.js`(26KB; `vite.config.ts:78-101` dev 미들웨어가 `/__manus__/debug-collector.js`를 주입), `manus-storage/`(4.9MB, `products/`와 중복 이미지), `products/`(2.6MB). robots/sitemap/favicon/manifest 없음.
- `client/index.html:15,22-30` og:url·hreflang 전부 `https://coway.co.kr/`(본사 도메인), `og:image` 상대경로, canonical 없음. `scripts/build-i18n-shells.mjs:59-66`은 title/description만 치환하고 `dist`·`dist/public` 양쪽을 순회.
- `client/src/lib/i18n/seoMeta.ts:39` ja description에 한글 조사 혼입. `copy-dist.js`는 옛 디렉터리명을 참조하는 죽은 사본. `vite.config.ts`는 187줄.

## 할 일
1. **서버 번들 분리**: `package.json` build의 esbuild를 `--outdir=dist/server`로, `start`를 `node dist/server/index.js`로. **`01-static-guard.mjs:71-72`의 esbuild 호출도 같은 outdir로**(게이트 4 "esbuild 프로덕션 서버 번들링"이 `dist/index.js` 존재를 검사하면 `dist/server/index.js`로 바꾼다). `copy-dist.cjs`는 `dist/public/*` → `dist/` 미러링만 하고 `dist/server`는 건드리지 않는다(순서: vite → esbuild → copy-dist → i18n shells → sitemap). 빌드 후 `dist/index.js`가 없어야 한다.
2. **공개 폴더 정리**: `mkdir -p docs/prd` 후 `prd-3d-showroom-x7k9m2v4.html` → `docs/prd/`로 `git mv`. `__manus__/` 삭제 **및** `vite.config.ts:78-101`의 디버그 수집기 주입 미들웨어 제거(옛 Manus 스캐폴딩, 사용처 없음 — 다른 참조가 있으면 grep 결과와 함께 보고 후 제거). `manus-storage/`·`products/`: 저장소 전체(`client/src`, `server`, `shared`, `client/index.html`)에서 `/manus-storage/`·`/products/` 참조를 grep해 **참조되는 파일만 남기고** 나머지 삭제. 같은 이미지가 두 폴더에 다른 이름으로 있으면 참조되는 한 벌만 남긴다. 삭제 목록과 근거를 보고에.
3. **보안 헤더(`vercel.json` `headers`)**: 전체 경로에 `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`. CSP는 넣지 않는다(G8). G1이 추가한 rewrite는 그대로 둔다. Vercel은 정적 파일을 rewrite보다 먼저 서빙하므로 robots/sitemap 예외 규칙은 불필요 — 배포 후 확인 항목으로 보고에 남긴다.
4. **사이트 URL 단일 소스**: `client/src/lib/siteUrl.ts` — `export const SITE_URL = (import.meta.env.VITE_SITE_URL ?? "").replace(/\/+$/, "")`. `vite/siteUrlPlugin.ts` 신설(vite.config.ts 200줄 방지 — **필수 분리**): (a) `resolveSiteUrl()`: `process.env.SITE_URL`이 있으면 그대로(이미 `https://` 포함 가능 → 정규화: 프로토콜 없으면 `https://` 붙이고, 끝 슬래시 제거), 없으면 `process.env.VERCEL_PROJECT_PRODUCTION_URL`에 `https://`를 붙임, 둘 다 없으면 `""`. (b) `define`으로 `import.meta.env.VITE_SITE_URL` 주입. (c) `transformIndexHtml`로 `__SITE_URL__` 플레이스홀더 치환 — siteUrl이 빈 문자열이면 그 플레이스홀더를 포함한 `<meta>`/`<link>` **태그 한 줄을 통째로 제거**. `vite.config.ts`는 이 플러그인을 import해 `plugins`에 추가만.
5. **`client/index.html`**: `og:url`·`canonical`·`hreflang` 9개·`og:image`를 `__SITE_URL__/…` 절대 URL로. `coway.co.kr` 문자열은 파일에서 완전히 제거. `<link rel="icon" href="/favicon.svg" type="image/svg+xml">`, `<link rel="manifest" href="/manifest.webmanifest">` 추가.
6. **언어 셸 `scripts/build-i18n-shells.mjs`**: title/description에 더해 `og:url`·`canonical`·`og:locale`을 언어별(`<siteUrl>/en/` 등)로 치환. 기존처럼 `dist`·`dist/public` 양쪽을 처리(copy-dist 다음에 실행되므로 순서 유지). siteUrl은 4번의 `resolveSiteUrl()`을 **같은 파일에서 import**(`vite/siteUrlPlugin.ts`를 ESM으로 import 가능하게 작성).
7. **robots·sitemap·favicon·manifest**: `client/public/robots.txt`(`User-agent: *`, `Disallow: /admin`, `Disallow: /api`, Sitemap 줄은 siteUrl이 있을 때만 `scripts/build-sitemap.mjs`가 `dist/robots.txt`에 덧붙임). `scripts/build-sitemap.mjs` 신설 — 8언어 홈 URL(`/`, `/en/` …) + `lastmod`(빌드일)로 `dist/sitemap.xml` 생성(siteUrl 없으면 생성 건너뛰고 경고). `favicon.svg`(단색 단순 마크, 외부 저작물 금지)·`manifest.webmanifest`(name "우리집 렌탈 가이드", short_name "렌탈가이드", theme_color `#2d4b3d`, background_color `#ffffff`, display standalone, icons=favicon.svg). build 스크립트 끝에 `node scripts/build-sitemap.mjs`.
8. **`seoMeta.ts:39`** ja 오타 수정. 다른 로케일 description도 `[가-힣]` grep으로 한글 혼입 검사(ko 제외) 후 수정.
9. **`copy-dist.js`** 삭제.
10. **`scripts/check-public-artifacts.mjs`** 신설(verify가 호출): `dist/index.js`·`dist/prd-3d-showroom-x7k9m2v4.html`·`dist/__manus__`·`dist/manus-storage`가 **없고**, `dist/server/index.js`·`dist/robots.txt`·`dist/manifest.webmanifest`·`dist/favicon.svg`가 **있고**, `dist/index.html`과 `dist/en/index.html`에 `coway.co.kr`이 없으면 `OK`·exit 0, 아니면 항목별 사유 출력·exit 1. (`dist/sitemap.xml`은 siteUrl 있을 때만 검사.)

## 하지 말 것
- `client/src/components/**`·`pages/**`·`locales`(G5) 수정 금지. `server/**`·`api/**` 수정 금지. `.env.example`은 G1 소유 — 보고에 "SITE_URL 키 추가 필요" 메모만.
- 이미지 리사이즈·WebP 변환은 G8. 여기서는 삭제·이동만.
- **파일 200줄 초과 금지**(코빌 규정). `vite.config.ts`에 플러그인 본문을 넣지 않는다.

## 보고
삭제·이동 파일 목록과 근거 / `npm run build` 후 `dist/` 최상위 목록 / `dist/index.html`·`dist/en/index.html` head 발췌 / verify 출력 / 배포 후 확인 항목(정적 파일 우선 서빙, SITE_URL env)
