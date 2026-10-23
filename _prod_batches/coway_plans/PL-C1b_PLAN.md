---
intent: PL-C1b — PL-C1 후속. GA4 를 send_page_view:false 로 바꿨는데 가림 처리된 페이지뷰 함수 gaPageView 가 호출부에 연결되지 않아(클로드가 PL-C1 owns 에 CustomerApp.tsx 를 빠뜨림) GA 에 페이지 방문이 0건이 된다. 기존 자체 page_view 호출 옆에 한 줄 연결. **prelaunch 브랜치 전용.**
risk: low
owns:
  - customer-home/client/src/CustomerApp.tsx
  - customer-home/client/src/CustomerApp.gaPageView.test.tsx
  - _prod_batches/REPORT_PL-C1b.md
owns_source: 클로드 확인(prelaunch, PL-C1 합류 후) — customer-home/client/src/CustomerApp.tsx:111 `track("page_view", maskTokenPath(location))`(라우트 변경마다 호출), customer-home/client/src/lib/ga4.ts:56 `gaPageView(pathname?)`(쿼리·해시 제거 + 토큰 경로 가림 후 gtag, window.gtag 없으면 무시 — 시험 client/src/lib/ga4.test.ts 로 검증됨).
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-C1b — GA 페이지뷰 연결

## 공통 규칙
owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 모든 명령은 동기로 끝까지. 시작 전 기준선 하네스 금지. 커밋 `feat(coway): PL-C1b-1 …` + REPORT(verify 원문 끝 30줄). 한글은 파일 편집 도구로.

## 할 일
1. CustomerApp.tsx:111 의 `track("page_view", …)` 바로 다음 줄에 `gaPageView(location)` 호출을 추가(import 는 `@/lib/ga4` 또는 기존 상대 경로 관례). 그 외 줄 변경 금지.
   - 시험 `client/src/CustomerApp.gaPageView.test.tsx`: window.gtag 목을 두고 `/my-consultation/abc123token?x=1` 로 이동 → gtag 가 page_view 로 호출되고 인자 어디에도 "abc123token"·"x=1" 없음 / 다른 경로로 이동 → 한 번 더 호출. (CustomerApp 전체 렌더가 무거우면 라우트 변경 훅만 렌더 — 기존 CustomerApp 시험의 목 방식 복사.)
