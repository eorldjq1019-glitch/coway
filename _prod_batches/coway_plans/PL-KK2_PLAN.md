---
intent: PL-KK2 — 리크루팅 랜딩에서 상담 신청서(/apply)로 가는 경로 제거. 사장님/운영 지시(2026-11-17) "상담 신청서 열기로 가는 경로 랜딩페이지에 있으면 안 됨, 신청 문의하기 모달로만". /apply 라우트 자체는 그대로(광고·캠페인 직접 링크용).
risk: low
owns:
  - partners-recruiting/client/src/components/landing/LandingApply.tsx
  - partners-recruiting/client/src/components/landing/lp2.content.test.tsx
  - _prod_batches/REPORT_PL-KK1.md
owns_source: 클로드 확인 — 랜딩(Home.tsx) 렌더 결과에서 /apply 링크는 LandingApply.tsx 의 #applyGo 하나뿐(시안 서버 DOM 조회 + grep). IncomeSimulator·ConsultBar·SiteHeader·HeroCollage 의 /apply 는 Home 에서 렌더되지 않는다.
verify: cd partners-recruiting && npx tsc --noEmit && npx vitest run client/src/components/landing/ --testTimeout=20000
attempt: 1
open:
  - 문구 키 apply.official.btn 은 화면에서 안 쓰이게 됨. 카탈로그·관리자 편집기에서 지울지는 사장님 결정(이번엔 남김)
---

# PL-KK2 — 랜딩에서 상담 신청서 링크 제거

- LandingApply 의 `#applyGo`(상담 신청서 열기 → /apply) 삭제. 카카오 버튼이 없으면 `.apply__btns` 묶음도 렌더하지 않는다.
- "안내받을 방법" 선택과 "간편 문의 남기기"(문의 모달)는 그대로.
- lp2.content.test 의 `/apply` 단언을 "링크가 없다" 단언으로 바꾼다(요구사항 변경).
