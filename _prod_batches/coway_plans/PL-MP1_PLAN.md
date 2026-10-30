---
intent: PL-MP1 — 사장님 10-30 "Meta 픽셀을 헤드에 넣으라는데" → 세컨드잡 사이트(good.cowaygoodlife.kr)에 Meta 픽셀(ID 1637086887909055) 설치 + 신청 완료를 Lead 전환으로(사장님 선택). 지금 CSP(vercel.json)가 외부 스크립트·인라인 스크립트를 막아 받은 코드를 그대로 붙이면 픽셀이 차단된다 → GA4 와 같은 방식(public 의 초기화 파일 + CSP 허용)으로 넣는다. 개인정보(이름·전화)는 Meta 로 보내지 않는다.
risk: medium
owns:
  - partners-recruiting/client/public/meta-pixel-init.js
  - partners-recruiting/client/index.html
  - partners-recruiting/vercel.json
  - partners-recruiting/server/vercelConfig.test.ts
  - partners-recruiting/client/src/lib/metaPixel.ts
  - partners-recruiting/client/src/lib/metaPixel.test.ts
  - partners-recruiting/client/src/lib/ga4.ts
  - _prod_batches/REPORT_PL-MP1.md
owns_source: 클로드 확인(main df918f3) — GA4 삽입 방식 client/index.html:94-95(`<script async src="https://www.googletagmanager.com/gtag/js?id=…">` + `<script src="/ga-init.js">`), 초기화 파일 client/public/ga-init.js(중복 방지 플래그 window.__gaInit). CSP partners-recruiting/vercel.json:36(script-src 'self' https://www.googletagmanager.com, connect-src 에 GA·Sentry 등, img-src https: 허용 — 인라인 스크립트 불가). CSP 시험 server/vercelConfig.test.ts:71-95(connect-src·script-src 단언 본보기). 서버 코드에는 CSP 헤더 정의 없음(grep "Content-Security-Policy" server = 시험 2개뿐). 페이지뷰 client/src/App.tsx:38-40(`useEffect(() => gaPageView(location), [location])`, 첫 렌더에도 불린다) → client/src/lib/ga4.ts:85 gaPageView. 신청 완료 client/src/pages/Apply.tsx:72 `gaLead()` → ga4.ts:102. ga4.ts(113줄) 에 PII 금지 키 검사 :16-36. 빌드 때 build-route-heads.mjs 가 dist/index.html 을 라우트별로 복사(index.html head 의 스크립트가 모든 라우트에 들어간다).
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-MP1 — 세컨드잡 사이트 Meta 픽셀(PageView + 신청 완료 Lead)

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 커밋 `feat(coway): PL-MP1 세컨드잡 사이트 Meta 픽셀(PageView·신청 완료 Lead)` + REPORT.

## 할 일 (순서대로)
1. 시험 먼저(실패 확인):
   - 새 `client/src/lib/metaPixel.test.ts`: (a) window.fbq 없음 → metaPageView·metaLead 가 던지지 않는다 (b) metaPageView 첫 호출은 fbq 를 부르지 않고(초기화 파일이 이미 PageView 를 보냄) 두 번째부터 `fbq("track","PageView")` (c) metaLead → `fbq("track","Lead")` 정확히 한 번, **두 번째 인자 없음**(이름·전화 등 어떤 값도 보내지 않는다) (d) gaLead() 호출 시 metaLead 도 불린다, gaPageView 호출 시 metaPageView 도 불린다.
   - `server/vercelConfig.test.ts` 에 **추가만**: script-src 에 `https://connect.facebook.net`, connect-src 에 `https://www.facebook.com`·`https://connect.facebook.net`. 기존 단언 수정 금지.
2. 새 `client/public/meta-pixel-init.js`: 사장님이 받은 기본 코드의 `<script>` 안쪽 그대로(`!function(f,b,e,v,n,t,s){…}(window, document,'script','https://connect.facebook.net/en_US/fbevents.js'); fbq('init', '1637086887909055'); fbq('track', 'PageView');`)를 ga-init.js 처럼 `if (!window.__metaPixelInit) { window.__metaPixelInit = true; … }` 로 감싼다.
3. `client/index.html`: :95 `<script src="/ga-init.js"></script>` 바로 아래 줄에 `<script src="/meta-pixel-init.js"></script>`. `<body>` 여는 태그 바로 다음에 `<noscript><img height="1" width="1" style="display:none" src="https://www.facebook.com/tr?id=1637086887909055&ev=PageView&noscript=1" alt="" /></noscript>`. 주석은 표준 `<!-- -->` 만(받은 코드 끝줄의 긴 대시 `<!— … —>` 는 쓰지 마라). 그 외 줄 그대로.
4. `vercel.json` CSP 한 줄에서 script-src 에 ` https://connect.facebook.net`, connect-src 끝에 ` https://www.facebook.com https://connect.facebook.net` 만 덧붙인다(다른 지시어·순서 그대로, 'unsafe-inline' 추가 금지).
5. 새 `client/src/lib/metaPixel.ts`: `metaPageView()`(모듈 변수로 첫 호출 건너뜀)·`metaLead()` — window.fbq 가 함수일 때만 호출, try/catch 로 실패 무시. `ga4.ts` gaPageView 끝에 `metaPageView();`, gaLead 끝에 `metaLead();`(+import). App.tsx·Apply.tsx 는 건드리지 마라.
6. 단일 vitest(metaPixel.test.ts·ga4.test.ts·server/vercelConfig.test.ts) → verify 포그라운드 끝까지 exit 0 → `npm run build` 뒤 `grep -c "meta-pixel-init.js" dist/public/index.html` 1 이상(경로가 다르면 실제 dist index.html 경로로) 을 REPORT 에 → 커밋. REPORT 에 바꾼 줄, 시험 결과, verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: 인라인 `<script>` 로 픽셀 넣기, CSP 에 'unsafe-inline'·와일드카드 추가, fbq 에 이름·전화·이메일·추천코드 등 매개변수 전달, 고객 사이트(customer-home) 수정, 동의 팝업 새로 만들기(이번 범위 밖), App.tsx·Apply.tsx 수정.
- 해도 된다: 새 파일 3개, index.html 2줄, CSP 두 지시어에 주소 추가, ga4.ts 두 줄+import, 시험 단언 추가.
