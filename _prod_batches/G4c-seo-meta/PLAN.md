---
intent: og/hreflang이 코웨이 본사 도메인을 가리키고 canonical·robots·sitemap·favicon·manifest가 없다. 사이트 URL을 빌드 시 단일 소스로 주입하고 SEO 파일을 만든다 (G4 3/3)
risk: medium
owns:
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/index.html
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/robots.txt
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/favicon.svg
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/manifest.webmanifest
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/build-i18n-shells.mjs
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/build-sitemap.mjs
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/check-public-artifacts.mjs
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/lib/i18n/seoMeta.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/lib/siteUrl.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/vite.config.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/vite/siteUrlPlugin.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/package.json
verify: cd "C:/Users/cs376/안티그래비티/코웨이/customer-home" && npm run build && node scripts/check-public-artifacts.mjs && npm run harness
attempt: 1
prior_failure:
  - none
open:
  - 실 배포 도메인 미정 — Vercel 기본 URL 자동 사용, 나중에 SITE_URL env 하나로 교체
---

# G4c — 사이트 URL·SEO 파일 (G4a·G4b 완료 후)

## 사실
- `client/index.html:15,22-30` og:url·hreflang 전부 `https://coway.co.kr/`, `og:image` 상대경로, canonical·icon·manifest 없음. `scripts/build-i18n-shells.mjs:59-66` title/description만 치환, `dist`·`dist/public` 양쪽 순회. `client/src/lib/i18n/seoMeta.ts:39` ja description에 한글 `를` 혼입. `vite.config.ts`는 187줄(G4b 후 조금 줄어듦).

## 할 일
1. `vite/siteUrlPlugin.ts` 신설(ESM, ≤120줄): `export function resolveSiteUrl(env = process.env): string` — `SITE_URL`이 있으면 프로토콜 없을 때 `https://` 보강·끝 슬래시 제거; 없으면 `VERCEL_PROJECT_PRODUCTION_URL`에 `https://` 부여; 둘 다 없으면 `""`. `export function siteUrlPlugin(): Plugin` — `config` 훅에서 `define["import.meta.env.VITE_SITE_URL"]`, `transformIndexHtml`에서 `__SITE_URL__` 치환(빈 값이면 그 플레이스홀더가 든 **줄 전체 제거**). `vite.config.ts`는 import해 `plugins`에 추가만.
2. `client/src/lib/siteUrl.ts`: `export const SITE_URL = (import.meta.env.VITE_SITE_URL ?? "").replace(/\/+$/, "")`.
3. `client/index.html`: `og:url`·`canonical`·hreflang 9개·`og:image`를 `__SITE_URL__/…` 절대 URL로, `coway.co.kr` 완전 제거. `<link rel="icon" href="/favicon.svg" type="image/svg+xml">`, `<link rel="manifest" href="/manifest.webmanifest">` 추가. `maximum-scale=1`은 **이번엔 건드리지 않는다**(G8).
4. `scripts/build-i18n-shells.mjs`: `resolveSiteUrl()`을 import해 언어 셸에 `og:url`·`canonical`·`og:locale`을 `<siteUrl>/<lang>/` 기준으로 치환(빈 값이면 해당 태그 제거). 기존 `dist`·`dist/public` 양쪽 처리 유지.
5. `client/public/robots.txt`(`User-agent: *` / `Disallow: /admin` / `Disallow: /api`). `scripts/build-sitemap.mjs` 신설: siteUrl 있으면 `dist/sitemap.xml`(8언어 홈, lastmod=빌드일)과 `dist/robots.txt` 끝에 `Sitemap:` 줄 추가, 없으면 경고 후 건너뜀. `package.json` build 끝에 `&& node scripts/build-sitemap.mjs`.
6. `favicon.svg`(단색 단순 마크, 외부 저작물 금지), `manifest.webmanifest`(name "우리집 렌탈 가이드", short_name "렌탈가이드", theme_color `#2d4b3d`, background_color `#ffffff`, display standalone, icons=favicon.svg).
7. `seoMeta.ts:39` ja 수정 + ko 제외 로케일 description `[가-힣]` grep 검사·수정.
8. `scripts/check-public-artifacts.mjs`에 검사 추가: `dist/robots.txt`·`dist/manifest.webmanifest`·`dist/favicon.svg` 존재, `dist/index.html`·`dist/en/index.html`에 `coway.co.kr` 없음.

## 하지 말 것
- `client/src/components|pages|locales` 수정 금지. `server/**` 수정 금지. `.env.example`(G1 소유)은 보고에 "SITE_URL 키 추가 필요" 메모만. **200줄 초과 금지**(vite.config.ts에 플러그인 본문 금지).

## 보고
`dist/index.html`·`dist/en/index.html` head 발췌 / check 출력 / 하네스 마지막 6줄 / 배포 후 확인 항목(SITE_URL env, 정적 파일 우선 서빙)
