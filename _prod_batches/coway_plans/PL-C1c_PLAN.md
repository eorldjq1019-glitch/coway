---
intent: PL-C1c — 사장님 10-23 "다 넣어라"(세컨드잡 사이트에도 GA4). 고객 사이트(PL-C1)와 **같은 측정 ID G-YHK3C9JT0Y** 를 쓰고 GA4 보고서에서 호스트 이름으로 사이트를 나눈다. 세컨드잡 페이지뷰(경로 바뀔 때마다)·신청 완료(lead)·주 버튼 클릭 이벤트. 개인정보(이름·전화·추천 코드 원문·토큰 경로)는 보내지 않는다. **prelaunch 브랜치 전용.**
risk: medium
owns:
  - partners-recruiting/client/index.html
  - partners-recruiting/client/public/ga-init.js
  - partners-recruiting/client/src/lib/ga4.ts
  - partners-recruiting/client/src/lib/ga4.test.ts
  - partners-recruiting/client/src/App.tsx
  - partners-recruiting/client/src/pages/Apply.tsx
  - partners-recruiting/client/src/pages/Home.tsx
  - partners-recruiting/vercel.json
  - partners-recruiting/server/vercelConfig.test.ts
  - _prod_batches/REPORT_PL-C1c.md
owns_source: 클로드 확인(prelaunch 5c55941) — 고객 쪽 원본(복사해 쓸 것, import 금지): customer-home/client/public/ga-init.js(10줄, `gtag("config","G-YHK3C9JT0Y",{send_page_view:false})`), customer-home/client/index.html:35-36(`<script async src="https://www.googletagmanager.com/gtag/js?id=G-YHK3C9JT0Y">` + `<script src="/ga-init.js">`), customer-home/client/src/lib/ga4.ts(gaEvent·gaPageView·gaLead·gaContactClick — PII 키 검출 시 미전송, 문자열 100자, maskTokenPath) / 고객 CSP(customer-home/vercel.json): script-src 에 `https://www.googletagmanager.com`, connect-src 에 `https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com` / 세컨드잡 CSP partners-recruiting/vercel.json 헤더 블록 1곳(`default-src 'self'; script-src 'self'; … connect-src 'self' https://*.googleapis.com … https://*.ingest.us.sentry.io; …`) / partners-recruiting/client/src/App.tsx:4 wouter `useLocation`, :34 `const [location] = useLocation()` / Apply.tsx:64 신청 mutation `onSuccess: (result) =>` / Home.tsx:71-75 HeroScrollSequence `onCtaClick={() => track({ eventType: "cta_click", … })}`. 세컨드잡 경로 중 토큰을 담는 것: `/campaign/:slug`(slug 는 공개 캠페인 이름이라 그대로 둬도 됨), `/customer`·`/survey` 는 쿼리에 토큰 — 쿼리는 지운다.
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-C1c — 세컨드잡 GA4

owns 밖 수정 금지(특히 customer-home 쪽 파일 — 코드는 **복사**, cross-app import 금지), push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 한글은 파일 편집 도구로. 하네스 포그라운드. 커밋 항목별 `feat(coway): PL-C1c-<번호> …` + REPORT(verify 원문 끝 30줄).

## 할 일
1. **실패하는 시험 먼저** ga4.test.ts: gtag 없으면 아무 일 없음 / `gaEvent("x", { name: "홍길동" })`·`{ phone: … }`·`{ referralCode: … }` → 미전송 / 문자열 100자 자름 / `gaPageView("/customer?token=abc#x")` → page_path `/customer` / `gaLead()` → `generate_lead` 1회(값 파라미터 없음) / `gaCtaClick("hero")` → 이벤트 이름 `cta_click`, 파라미터 `{ location: "hero" }`.
2. ga4.ts: 고객 ga4.ts 의 gaEvent·gaPageView 를 복사하되 PII 검사는 이 파일 안에 키 목록(name·phone·email·referralCode·code·token·customerName 등, 대소문자 무시)으로 둔다(세컨드잡 shared 에 같은 함수가 있으면 그걸 쓴다 — grep 확인). `gaLead()`·`gaCtaClick(location)` 추가.
3. index.html 에 고객과 같은 두 script 태그(GA ID 동일), client/public/ga-init.js 복사.
4. App.tsx: `location` 이 바뀔 때마다 `gaPageView(location)` (useEffect, 정리 함수 불필요 — 리스너 아님). Apply.tsx:64 onSuccess 첫 줄에 `gaLead()`. Home.tsx:73 onCtaClick 에 기존 track 유지 + `gaCtaClick("hero")`.
5. vercel.json CSP: script-src 에 `https://www.googletagmanager.com`, connect-src 에 `https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com` 추가(기존 항목 유지). vercelConfig.test.ts 에 이 세 출처가 CSP 에 있다는 단언 추가(기존 단언 유지).

## 하지 마라 / 해도 된다
- 하지 마라: 관리자 화면 집계, 신청서 입력값을 이벤트에 싣기, 고객 사이트 파일 수정, 측정 ID 하드코딩을 여러 곳에(ga4.ts 상수 + index.html·ga-init.js 두 곳만).
- 해도 된다: 새 시험 파일.
