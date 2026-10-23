---
intent: PL-C4 — 출시 전 점검 8·9·10·15·16(파트너스 SEO). 세컨드잡 사이트는 모든 경로가 같은 index.html 머리말을 써서 경로별 제목·설명·canonical·og:url 이 없고, og:image 가 상대 경로, JSON-LD Organization url 이 실제 도메인과 다른 https://partners.coway.com, robots 의 Sitemap 이 상대 경로, 광고용 /campaign/:slug 가 검색에 노출될 수 있다. **prelaunch 브랜치 전용.**
risk: medium
owns:
  - partners-recruiting/client/index.html
  - partners-recruiting/client/public/robots.txt
  - partners-recruiting/scripts/build-route-heads.mjs
  - partners-recruiting/scripts/build-route-heads.test.mjs
  - partners-recruiting/shared/routeHeads.ts
  - partners-recruiting/package.json
  - partners-recruiting/vercel.json
  - partners-recruiting/server/vercelConfig.test.ts
  - partners-recruiting/server/routeHeads.c4.test.ts
  - partners-recruiting/scripts/check-public-artifacts.mjs
  - partners-recruiting/vitest.config.ts
  - _prod_batches/REPORT_PL-C4.md
owns_source: 클로드 확인(서브 조사, prelaunch c1c3f36) — partners-recruiting/client/index.html(104줄): title :18, description :6, og:type·locale :8-9, og:title·description·image :10-12(og:image 상대 `/og-partners.png`), twitter:card :13, canonical·og:url·og:site_name·twitter:image 없음, JSON-LD Organization :20-28(url https://partners.coway.com :25), FAQ JSON-LD 자리 :29(scripts/build-jsonld.mjs 가 빌드 후 주입) / client/public/og-partners.png 960×504 / robots.txt: Disallow /customer·/survey·/api, `Sitemap: /sitemap.xml`(상대) / 라우트 partners-recruiting/client/src/App.tsx:42-55(/, /strength, /tools, /customer, /campaign/:slug, /survey, /apply, /apply/complete, /privacy, /terms, /404) / vercel.json(51줄) :43 /api/(.*)→/api/index.ts, :47-48 /(.*)→/index.html, 헤더 블록 있음 / package.json build: vite build → esbuild → copy-dist.cjs → scripts/build-jsonld.mjs → scripts/check-public-artifacts.mjs(dist/index.html·robots·server-dist 존재만) — build-jsonld 가 dist/index.html·dist/public/index.html 둘 다 쓰는 패턴. **sitemap.xml 은 PL-C8 소관 — 건드리지 마라.**
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-C4 — 세컨드잡 경로별 머리말·검색 노출 정리

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지(새 패키지 없이 node 표준만). 화면(본문) 변경 금지.
2. 모든 명령은 동기로 끝까지. 시작 전 기준선 하네스 금지.
3. **실패하는 시험 먼저**. 200줄 규칙(파트너스는 시험 파일도 센다).
4. 커밋 항목별(`feat(coway): PL-C4-<번호> …`) + REPORT(verify 원문 끝 30줄). 한글은 파일 편집 도구로(셸 금지), 커밋 전 diff 에 `??` 없는지 확인.

## 할 일
1. **경로별 머리말 표** shared/routeHeads.ts: `SITE_URL = "https://good.cowaygoodlife.kr"`, `ROUTE_HEADS: { path, title, description, noindex? }[]` — `/`(지금 index.html 의 title·description 그대로), `/strength`, `/tools`, `/apply`, `/privacy`, `/terms` 는 각 화면의 실제 제목을 원문(해당 페이지 컴포넌트의 h1·첫 문단)에서 가져와 "○○ | 코웨이 더좋은 공식대리점" 형식(지어내지 말고 화면 문구를 쓴다, REPORT 에 출처 줄). `/apply/complete`·`/customer`·`/survey`·`/404` 는 noindex.
2. **빌드 후 생성** scripts/build-route-heads.mjs(package.json build 에서 build-jsonld 다음에 실행): dist/index.html 을 읽어, ROUTE_HEADS 각 경로마다 `dist/<path>/index.html`(루트는 덮어쓰기)과 `dist/public/<path>/index.html`(build-jsonld 와 같은 두 곳 패턴)을 만든다 — title·description·og:title·og:description 교체, `<link rel="canonical" href="SITE_URL+path">`·`og:url`·`og:site_name="코웨이 더좋은 공식대리점"`·`twitter:image` 추가, og:image 는 `SITE_URL/og-partners.png` 절대 경로와 `og:image:width 960`·`og:image:height 504`(실제 크기 — 1200×630 이미지는 자산이 없어 이번엔 만들지 않는다, REPORT 에 "1200×630 이미지 필요" 기록), noindex 경로는 `<meta name="robots" content="noindex">`. JSON-LD Organization url 은 index.html 원본에서 SITE_URL 로 고친다. **FAQ JSON-LD(build-jsonld.mjs:55-63 이 주입, id="faq-jsonld")는 루트 `/` 에만 남기고 다른 경로 결과에서는 그 script 를 지운다.** 정적 HTML 이 생긴 경로는 Vercel 이 파일을 먼저 서빙하므로 vercel.json catch-all 은 건드리지 않는다.
   - check-public-artifacts.mjs 에 생성 파일 존재 검사 추가(각 경로 dist/<path>/index.html).
   - 시험 scripts/build-route-heads.test.mjs: 임시 폴더에 가짜 dist/index.html → 생성 결과에 경로별 title·canonical·og:url·절대 og:image, noindex 경로엔 robots noindex, 루트 index.html 의 FAQ JSON-LD 주입분(build-jsonld 결과)이 보존됨 / server/routeHeads.c4.test.ts: ROUTE_HEADS 의 모든 path 가 App.tsx 라우트에 있고, **반대로 App.tsx 의 정적 라우트(동적 `/campaign/:slug` 제외)가 모두 ROUTE_HEADS 에 있음**, SITE_URL 이 https://good.cowaygoodlife.kr. 비루트 생성 결과에 faq-jsonld 없음·루트엔 있음. 새 scripts 시험이 실행되도록 vitest.config.ts 의 node 프로젝트 include 에 `scripts/build-route-heads.test.mjs` 추가.
3. **robots·campaign**: robots.txt `Sitemap:` 을 `https://good.cowaygoodlife.kr/sitemap.xml` 로. **`/customer`·`/survey` 의 Disallow 는 지우고 `/apply/complete` 도 Disallow 하지 않는다**(차단하면 크롤러가 noindex 를 못 읽어 주소가 검색에 남는다) — 대신 생성 HTML 의 noindex 와 vercel.json headers 의 `X-Robots-Tag: noindex`(`/customer`·`/survey`·`/apply/complete`·`/404`)로 막는다. `/api` Disallow 는 유지. vercel.json headers 에 `/campaign/(.*)` → `X-Robots-Tag: noindex` 추가(기존 헤더 블록 형식). vercelConfig.test.ts 에 이 헤더들(/campaign/(.*)·/customer·/survey·/apply/complete·/404) 단언 추가(기존 단언 유지), robots.txt 에 /customer·/survey Disallow 가 없음 단언.

## 하지 마라 / 해도 된다
- 하지 마라: sitemap.xml 수정(PL-C8), vercel.json rewrites 수정(PL-C3), 화면 컴포넌트 수정, og 이미지 새로 그리기.
- 해도 된다: 새 스크립트·시험 파일.
