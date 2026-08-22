# 미사용 toggleOnboardingTask 삭제 (조사 완료 — 진짜 중복 코드)

## 배경
`server/db/partnerSurveys.ts`의 `toggleOnboardingTask`는 Phase 1 관리자 통합
작업 때 partners-recruiting에서 옮겨온 함수인데, 원래 용도(파트너스 신청자가
자기 고객포털 링크에서 온보딩 체크리스트를 스스로 체크하는 기능)는
partners-recruiting 자체에 이미 완전히 구현되어 동작 중이다(`server/routers.ts`의
`public.onboardingToggle`, `client/src/pages/CustomerPortal.tsx`). customer-home은
렌탈 홈투어 서비스라 "파트너스 신청자 온보딩"이라는 개념 자체가 이 앱의 어떤
화면에도 존재하지 않는다 — 이건 미완성 기능이 아니라 순수 복사본이다
(재검토 완료, 확신 있음).

## 작업
1. `grep -rn "toggleOnboardingTask" server client`로 정말 아무 데서도 안 쓰이는지
   다시 한번 재확인(이미 여러 번 확인했지만 최종 확인).
2. `server/db/partnerSurveys.ts`에서 `toggleOnboardingTask` 함수 정의 삭제.
   `onboardingProgress` 컬렉션을 참조하는 다른 함수가 이 파일에 더 있다면
   그것도 같이 쓰이는지 확인해서, 마찬가지로 안 쓰이면 정리(단, 확신 없으면
   남겨둘 것).

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- Git 상태 확인 후 커밋(푸시는 하지 말 것)
