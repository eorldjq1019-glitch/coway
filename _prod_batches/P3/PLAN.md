---
intent: 사장님 지적(2026-09-08) — 파트너스 헤더 좌측 로고/브랜드 블록을 눌러도 맨 위로 올라가지 않는다. 홈("/")에서 같은 경로 Link는 wouter가 스크롤을 건드리지 않는다
risk: low
owns:
  - partners-recruiting/client/src/components/SiteHeader.tsx
  - partners-recruiting/client/src/components/SiteHeader.test.tsx
  - _prod_batches/P3/**
verify: cd partners-recruiting && node ../customer-home/scripts/check-artifacts.mjs P3 && npm run check && npm test -- --run && npm run build
attempt: 1
prior_failure:
  - none
open:
  - none
---
# P3 — 헤더 로고 클릭 시 최상단으로

## 공통 규칙
재해석 금지. 미커밋 변경 원복 금지. push 금지. 세컨드브레인 접근 금지. 이미지 수정 금지. 검증 포그라운드. 커밋 1개 `P3: 헤더 브랜드 블록 클릭 시 홈 최상단으로 스크롤`. REPORT는 명령 출력 원문.

## 사실(클로드 확인)
- `SiteHeader.tsx:31-35` 브랜드 블록은 `<Link href="/" aria-label="코웨이 파트너스 홈으로 이동">`. 현재 경로가 "/"이면 라우터 변화가 없어 스크롤이 그대로다. 우측 `Link href="/"`(68행)도 동일.

## 할 일
1. `SiteHeader.tsx`: 31행·68행 두 `Link href="/"`에 `onClick` 추가 — `useLocation()`으로 현재 경로가 "/"이면 `e.preventDefault()` 후 `window.scrollTo({ top: 0, behavior: "smooth" })`; 다른 경로면 기본 이동(아무 것도 안 함). 핸들러 하나(`handleHomeClick`)로 두 곳 공유. `prefers-reduced-motion: reduce`면 `behavior: "auto"`.
2. 테스트 `SiteHeader.test.tsx`(없으면 신설): (a) 경로 "/"에서 브랜드 블록 클릭 → `window.scrollTo` 1회 호출, top 0; (b) 경로 "/strength"에서 클릭 → scrollTo 0회.
3. 허용: `useLocation` import(wouter). 그 외 헤더 마크업·스타일 변경 금지. 기존 테스트 삭제 금지.
