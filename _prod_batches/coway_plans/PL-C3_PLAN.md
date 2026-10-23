---
intent: PL-C3 — 출시 전 점검 13(실제 404). 두 사이트 모두 vercel.json 마지막 `/(.*)` → `/index.html` 때문에 없는 주소도 HTTP 200(소프트 404)이라 검색엔진이 엉뚱한 주소를 색인하고 깨진 링크를 못 찾는다. 알려진 화면 경로만 index.html 로 보내고 나머지는 서버가 404 상태 + 브랜드 404 화면(noindex)으로 응답하게 한다. **prelaunch 브랜치 전용 — 반드시 Vercel 프리뷰에서 주소별 상태를 실측한 뒤에만 main 으로(루트 라우팅 변경은 로컬 시험이 운영 500 을 못 잡은 전례가 있다).**
risk: high
owns:
  - customer-home/vercel.json
  - customer-home/shared/publicRoutes.ts
  - customer-home/server/_core/notFoundHtml.ts
  - customer-home/server/_core/app.ts
  - customer-home/server/notFound.c3.test.ts
  - customer-home/server/vercelRoutes.c3.test.ts
  - customer-home/server/hb1b.test.ts
  - customer-home/server/storeSwitch.test.ts
  - customer-home/server/vercelConfig.test.ts
  - partners-recruiting/vercel.json
  - partners-recruiting/api/index.ts
  - partners-recruiting/server/notFoundHtml.ts
  - partners-recruiting/server/notFound.c3.test.ts
  - partners-recruiting/server/vercelConfig.test.ts
  - customer-home/docs/design/dual-store/public-writes.json
  - _prod_batches/REPORT_PL-C3.md
owns_source: 클로드 확인(서브 조사, prelaunch c1c3f36) — 고객 customer-home/vercel.json(206줄) rewrites :125-206 순서: /ops-f4zbc3ay(.html)·/sitemap-store.xml·/c/(.*)·/product/(.*)·/benefits(/(.*))·/reviews·/guide(/(.*))·/api/(.*)·/manus-storage/(.*) → /api/index.ts, `/(en|ms|th|id|vi|zh|ja)`·`…/(.*)` → `/$1/index.html`, /confirm/(.*) → /index.html, /promo(/) → /promo/index.html, google·naver 인증 html → /api/index.ts, **:203-204 `/(.*)` → `/index.html`**. 화면 라우트 customer-home/client/src/CustomerApp.tsx:65-101(/, /r/:token, /plan/:token, /confirm(/:token), /my-consultation/:token, /partner/p/:token, /privacy, /terms, /store, /c/:slug, /product/:id, /benefits(/:tab), /reviews, /search, /m/:code, /guide(/:slug), /showroom-k7q2m9xa(client/src/store/legacyPath.ts:2), /:lang/…, /promo, /p/:slug, /home-preview, /404, /:lang). 고객 서버 진입 customer-home/api/index.ts = `createApp().app`(server/_core/app.ts 173줄, catch-all 404 없음, jsonErrorHandler :170), 기존 404 화면 렌더 server/seo/storeSeoRender.ts:181 renderFallbackPage(template,{notFound}) + server/_core/storeSeoRoutes.ts:40-77 템플릿 로드(dist/index.html → 실패 시 origin/index.html fetch). 파트너스 partners-recruiting/vercel.json(51줄) :43 /api/(.*) → /api/index.ts, :47-48 `/(.*)` → `/index.html`; 화면 라우트 partners-recruiting/client/src/App.tsx:42-55(/, /strength, /tools, /customer, /campaign/:slug, /survey, /apply, /apply/complete, /privacy, /terms, /404); **파트너스 Vercel 진입은 partners-recruiting/api/index.ts 의 자체 express 앱(52줄) — server/_core/app.ts createApp 은 Vercel 에 연결돼 있지 않다(여기에 핸들러를 달면 운영에서 안 돈다).** 기존 시험 server/hb1b.test.ts:194-213(google·naver rewrite 가 catch-all 앞), server/storeSwitch.test.ts:8-27.
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build && cd ../customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-C3 — 실제 404 (두 사이트)

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지.
2. 모든 명령은 동기로 끝까지. 시작 전 기준선 하네스 금지.
3. **실패하는 시험 먼저**. 200줄 규칙(파트너스는 시험 파일도 센다).
4. 커밋 항목별(`feat(coway): PL-C3-<번호> …`) + REPORT(verify 원문 끝 30줄 + 아래 4번 표). 한글은 파일 편집 도구로, 커밋 전 diff 에 `??` 없는지 확인.
5. 기존 rewrite 의 **순서와 대상은 바꾸지 마라** — 마지막 catch-all 한 줄만 아래처럼 바꾸고 그 앞에 화면 경로 rewrite 를 넣는다. **예외: 할 일 1 의 언어 rewrite(:179)와 `/confirm/(.*)`(:183)은 지정대로 축소한다.**

## 할 일
1. **고객 화면 경로 목록** customer-home/shared/publicRoutes.ts: `SPA_ROUTE_SOURCES: string[]` — CustomerApp.tsx 의 화면 경로 중 vercel.json 의 앞선 rewrite 가 이미 처리하지 않는 것을 Vercel `source` 문법으로. **동적 조각은 한 조각만**(`([^/]+)` — 클라이언트 `:token` 이 한 조각만 받으므로 `/plan/a/b` 는 404 여야 한다): `/`, `/r/([^/]+)`, `/plan/([^/]+)`, `/confirm`, `/confirm/([^/]+)`, `/my-consultation/([^/]+)`, `/partner/p/([^/]+)`, `/privacy`, `/terms`, `/store`, `/search`, `/m/([^/]+)`, `/p/([^/]+)`, `/home-preview`, `/404`, `/showroom-k7q2m9xa`(legacyPath.ts 값과 같게). **언어 경로**: 기존 `/(en|ms|th|id|vi|zh|ja)/(.*)` → `/$1/index.html`(:179)을 실제 `/:lang/…` 화면만 남기도록 `/(en|…|ja)/(privacy|terms|promo)` 와 `/(en|…|ja)/(p|r|my-consultation)/([^/]+)`·`/(en|…|ja)/partner/p/([^/]+)` → `/$1/index.html` 로 바꾼다(`/(en|…)` 단독 :175 은 그대로, **후행 슬래시 `/(en|…|ja)/` 도 `/$1/index.html` 로 200 유지** — 기존 헤더 :116 과 맞춤). 기존 :183 `/confirm/(.*)` 도 `/confirm/([^/]+)` 로. (`/promo` 는 기존 rewrite, `/c`·`/product`·`/benefits`·`/reviews`·`/guide` 는 서버.)
2. **고객 vercel.json**: :203-204 `/(.*)` → `/index.html` 를 지우고, 그 자리에 SPA_ROUTE_SOURCES 각각 → `/index.html` rewrite(같은 순서), 맨 끝에 `{ "source": "/(.*)", "destination": "/api/index.ts" }`. **고객 서버 404 화면**(고객은 SPA 템플릿 그대로 — 모듈 스크립트 허용, 클라이언트 NotFound 가 그려진다; 스크립트 금지는 파트너스 최소 HTML 에만 적용): 새 server/_core/notFoundHtml.ts 에 `notFoundHandler(req,res)` — GET·HEAD 이고 경로가 `/api/` 로 시작하지 않으면 storeSeoRoutes.ts 의 템플릿 로드(같은 함수 재사용 — export 가 없으면 이 파일에서 같은 로직 호출 대신 storeSeoRoutes.ts 의 함수를 export 하는 1줄 변경은 owns 밖이므로 하지 말고, renderFallbackPage 에 넘길 템플릿을 같은 후보 경로에서 직접 읽는다)로 `renderFallbackPage(template, { notFound: true })` 를 `status(404)`·`Cache-Control: public, s-maxage=60`·`X-Robots-Tag: noindex` 로 보낸다(템플릿 못 읽으면 최소 HTML "페이지를 찾을 수 없습니다" + 홈 링크, 404). `/api` 와 `/api/*` 미등록 경로는 HTML 404 핸들러 **앞에** 전용 JSON 404 핸들러(`404`, `application/json`, `{ "error": "NOT_FOUND" }`)를 둔다(지금은 Express 기본 HTML 404 라 명시한다). app.ts 의 **라우트·tRPC·storeSeoRoutes 등록이 모두 끝난 뒤, jsonErrorHandler 앞**에 `app.use(notFoundHandler)`. api/index.ts 가 createApp().app 을 쓰므로 운영 진입에 연결된다.
3. **파트너스**: vercel.json :47-48 을 지우고 `/`, `/strength`, `/tools`, `/customer`, `/campaign/([^/]+)`, `/survey`, `/apply`, `/apply/complete`, `/privacy`, `/terms`, `/404` 각각 → `/index.html`, 맨 끝 `/(.*)` → `/api/index.ts`. **partners-recruiting/api/index.ts**(Vercel 진입 — server/_core/app.ts 아님)의 tRPC·기존 라우트 등록 뒤에 partners-recruiting/server/notFoundHtml.ts 의 핸들러: `/api`·`/api/*` 미등록은 고객과 같은 JSON 404 핸들러를 먼저, 그 외 GET·HEAD → 404 + noindex + 최소 브랜드 HTML(제목 "페이지를 찾을 수 없습니다 | 코웨이 더좋은 공식대리점", 홈·신청 링크, 인라인 스크립트·외부 스크립트 없음 — CSP 영향 없게).
4. **시험**: customer-home/server/vercelRoutes.c3.test.ts — CustomerApp.tsx 의 라우트 경로를 실제 문법대로 모두 뽑아(`path="…"`·`path={"…"}`·`path={상수}` — 상수는 legacyPath.ts 등에서 값을 읽어 치환, **추출 건수와 기대 경로 집합 전체를 단언**해 0건 추출로 통과하지 않게) 각 경로(토큰 자리엔 샘플 값)가 vercel.json rewrites 를 위에서부터 Vercel 매칭 규칙(source 의 `(.*)`·리터럴·`$1`)으로 평가했을 때 `/api/index.ts` 의 **마지막 catch-all 이 아닌** 규칙에 걸리는지(= 화면 경로가 404 로 떨어지지 않음), 마지막 규칙이 `/(.*)`→`/api/index.ts`, google·naver 규칙이 catch-all 앞(hb1b 단언 유지). 파트너스 vercelConfig 시험에 같은 평가. server/notFound.c3.test.ts(두 앱 각각): 서버 진입 앱(고객 createApp().app, 파트너스 api/index.ts 의 default export)에 supertest 류로 `/no-such-page` GET → 404·noindex·HTML, `/api/no-such` → 지금과 같은 상태·형식(JSON), 존재하는 서버 경로(고객 /sitemap-store.xml 은 템플릿 의존이라 제외하고 /api/health) → 200. 추가 단언: `/plan/abc` 200 규칙·`/plan/a/b`·`/plan/`·`/plan/a%2Fb` 는 catch-all(404) / `/en/privacy` 언어 규칙·`/en/no-such` catch-all / 7개 언어 각각 `/xx` 와 `/xx/` → 언어 규칙(200) / `/campaign/x` 화면·`/campaign/x/y` catch-all / `/api/no-such` → 404 JSON(Content-Type·본문). REPORT 에 경로별 기대 상태 표(화면 경로 200 / 없는 경로 404 / 빌드 결과 dist/assets 에 실제로 있는 자산 하나 200 / `/assets/no-such.js` 404 / /api/health 200) — 자산 경로는 빌드 후 실제 파일명에서 고른다.
5. 마지막에 `node scripts/ds/scan-public-writes.mjs --write`(customer-home, 정상 JSON 확인 후).

## 하지 마라 / 해도 된다
- 하지 마라: 기존 rewrite·headers 순서·대상 변경(마지막 catch-all 제외), storeSeoRoutes.ts·CustomerApp.tsx·App.tsx 수정, 파트너스 server/_core/app.ts 에 핸들러 추가, 404 화면에 외부·인라인 스크립트.
- 해도 된다: 새 파일, supertest 가 이미 devDependency 면 사용(없으면 express 앱을 http 로 띄워 fetch).
