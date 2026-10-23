---
intent: PL-C1(+C9) — 출시 전 점검 1·17번. 고객 사이트(coway.cowaygoodlife.kr)에 사장님이 준 GA4 측정 ID(G-YHK3C9JT0Y, "코웨이꺼야")로 GA4 를 한 번만 로드하고, 상담 접수가 **서버에서 성공한 뒤** generate_lead 를 1회, 전화·카카오 클릭에 contact_click 을 보낸다. 개인정보 파라미터는 차단. 처리방침의 분석 도구 항목은 초안 문서만(게시는 사장님이 관리자에서). **prelaunch 브랜치 전용 — 사장님 확인 전 운영 공개 금지.**
risk: medium
owns:
  - customer-home/client/index.html
  - customer-home/client/public/ga-init.js
  - customer-home/client/src/lib/ga4.ts
  - customer-home/client/src/lib/ga4.test.ts
  - customer-home/shared/csp.ts
  - customer-home/vercel.json
  - customer-home/server/_core/app.ts
  - customer-home/server/csp.test.ts
  - customer-home/server/vercelConfig.test.ts
  - customer-home/client/src/store/StoreConsultModal.tsx
  - customer-home/client/src/store/sections/HomeQuickConsult.tsx
  - customer-home/client/src/components/promo/usePromoSubmit.ts
  - customer-home/client/src/hooks/useHomeDialogs.ts
  - customer-home/client/src/components/home/HomeDialogHub.tsx
  - customer-home/client/src/store/StoreFloatingContact.tsx
  - customer-home/client/src/store/StoreHeader.tsx
  - customer-home/client/src/store/StoreMobileMenu.tsx
  - customer-home/docs/design/prelaunch/GA4_DEBUGVIEW.md
  - customer-home/docs/design/prelaunch/PRIVACY_ANALYTICS_DRAFT.md
  - _prod_batches/REPORT_PL-C1.md
owns_source: 클로드 확인(서브 조사, main b273691) — GA·gtag·googletagmanager·G-YHK3C9JT0Y 소스 0건(customer-home/client/index.html:39 는 main.tsx 모듈만) / CSP customer-home/shared/csp.ts:9 `scriptSrc: ["'self'"]`(unsafe-inline 제거 — 인라인 gtag 부트스트랩 불가), :13 connectSrc 에 GA 도메인 없음, customer-home/vercel.json:41 이 같은 CSP 문자열 복제(server/csp.test.ts 가 vercel.json === CSP_HEADER_VALUE 드리프트 검사, server/_core/app.ts helmet 디렉티브도 같은 출처) / 자체 분석 client/src/lib/track.ts(/api/track) — PII 차단 shared/analytics.ts:3 PII_FORBIDDEN_KEYS·:16 hasPiiKeys / 상담 접수 호출부 `grep -rln "createConsultation\|consultations.create" customer-home/client/src`(StoreConsultModal.tsx·HomeQuickConsult.tsx·usePromoSubmit.ts·useHomeDialogs.ts·HomeDialogHub.tsx — 각 onSuccess 원문 확인) / tel 링크 store/StoreFloatingContact.tsx:30·StoreHeader.tsx:82·StoreMobileMenu.tsx:140(track 없음).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-C1 — GA4(고객 사이트)

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지(GA 는 npm 패키지 없이). 화면 디자인 변경 금지.
2. 모든 명령은 동기로 끝까지 기다린다. 시작 전 기준선 하네스 금지.
3. **실패하는 시험 먼저**. 200줄 규칙.
4. 커밋은 항목별(`feat(coway): PL-C1-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄).
5. 한글은 파일 편집 도구로 쓰고 셸로 쓰지 마라. 커밋 전 diff 에 `??` 깨짐이 없는지 확인.

## 할 일
1. **로드(1회·인라인 없음)**: client/index.html `<head>` 에 `<script async src="https://www.googletagmanager.com/gtag/js?id=G-YHK3C9JT0Y"></script>` 와 `<script src="/ga-init.js"></script>`(새 파일 client/public/ga-init.js — `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;gtag('js',new Date());gtag('config','G-YHK3C9JT0Y',{send_page_view:false});` 한 번만, 이미 `window.__gaInit` 이면 아무것도 안 함). 측정 ID 는 이 두 곳에만(관리자 화면 admin index·관리자 진입 HTML 이 따로 있으면 거기엔 넣지 마라 — 관리자 페이지는 수집하지 않는다). CSP: csp.ts 의 scriptSrc 에 `https://www.googletagmanager.com`, connectSrc 에 `https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com`, imgSrc 는 이미 https: 허용 — vercel.json 의 CSP 문자열·app.ts helmet 이 같은 값이 되게(드리프트 시험 유지).
1-1. **page_view 는 직접·가림 처리 후**: 자동 page_view 를 끄고(위 send_page_view:false), ga4.ts 의 `gaPageView(pathname)` 이 쿼리·해시를 뺀 경로를 기존 가림 함수(server/_core/tokenPath.ts 의 maskTokenPath 와 같은 규칙 — 클라이언트에 같은 함수가 있으면 그것, 없으면 client/src/lib/monitoring.ts 의 가림 로직 재사용)로 토큰을 가린 뒤 `page_location`(origin+가린 경로)·`page_path` 로 보낸다. 라우트 변경 때 호출(기존 page_view track 호출부 CustomerApp.tsx:111 옆). 시험: `/confirm/abc123token`·`/my-consultation/xyz789` → 전송값에 원 토큰 없음, `?phone=010…`·`#x` 제거.
2. **이벤트 도우미** client/src/lib/ga4.ts: `gaEvent(name, params)` — window.gtag 없으면 무시, params 는 shared/analytics.ts 의 hasPiiKeys 로 검사해 PII 키가 있으면 보내지 않고 console.warn 없이 버린다. 값은 문자열·숫자·불리언만, 문자열 100자 자름. `generate_lead`: 명시적 헬퍼 `gaLead(consultationId: string, source: string)` — 상담 접수 호출부 5곳(owns_source)의 onSuccess 안에서 **응답이 `isDuplicate !== true` 이고 `id` 가 비어 있지 않으며 `id !== "consultation-ok"`(허니팟 가짜 성공, server/routers/consultations.ts:32-33) 이고 화면 입력 website(허니팟)가 비었을 때만** 부른다. 파라미터 `{ source }`(상담 id·이름·전화 금지). 같은 id 두 번 방지는 sessionStorage 키 `ga_lead_<id>`(id 는 저장만) — sessionStorage 읽기·쓰기는 try/catch 로 감싸 실패해도 예외를 던지지 않는다(저장 실패 시엔 그냥 1회 전송). `contact_click`: tel 링크 3곳과 카카오 링크(있으면 grep 으로 찾아 REPORT)에 `{ method: "phone" | "kakao", location: "<위치 이름>" }`.
   - 시험 `client/src/lib/ga4.test.ts`: gtag 없으면 무시 / `{ phone: "010…" }`·`{ name: "x" }` → gtag 호출 0 / 같은 상담 id generate_lead 두 번 → 1회 / 성공 콜백 전(실패)에는 0회(호출부 하나를 렌더 시험으로 — 실패 시 gtag 0) / 응답 `{id:"",isDuplicate:true}` → 0 / `{id:"consultation-ok"}` → 0 / sessionStorage.setItem 이 SecurityError 를 던져도 gaLead 가 throw 하지 않고 화면 성공 상태 유지.
3. **문서 2개**: docs/design/prelaunch/GA4_DEBUGVIEW.md(프리뷰에서 DebugView 로 확인하는 절차 — `?debug_mode=true` 또는 GA Debugger, 확인할 이벤트 3개), docs/design/prelaunch/PRIVACY_ANALYTICS_DRAFT.md(처리방침 '자동 수집 장치·분석 도구' 항목 초안 — 수집 항목(쿠키 식별자·방문 기록·기기 정보), 이용 목적, 보유 기간(GA 데이터 보관 설정 기간 — 사장님이 GA 관리에서 고르는 값이라 빈칸 표시), 거부 방법(브라우저 쿠키 설정·GA 차단 부가기능), 제3자(구글) 국외 이전 고지 문구 — **실제 약관 문서·화면은 수정하지 마라**).

## 하지 마라 / 해도 된다
- 하지 마라: 파트너스 사이트에 GA 추가(사장님 확인 대기), 관리자 페이지 수집, 자체 track.ts 변경, 약관 본문 수정, 광고 기능(google signals 등) 켜기.
- 해도 된다: 시험에서 window.gtag 목.
