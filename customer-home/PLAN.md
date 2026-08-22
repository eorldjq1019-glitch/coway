# 모바일 전용 제품 마커 위치(mobileLeft/mobileTop) 실제 적용

## 배경
관리자 제품 편집 폼(`AdminProductFormPlacement.tsx`)에 모바일 전용 마커 위치
필드(`mobileLeft`/`mobileTop`)가 있고, 하드코딩 기본 데이터(`components/home/types.ts`)에도
일부 제품은 데스크톱과 다른 모바일 좌표가 저장돼 있다(예: 공기청정기
`left:36.5%` vs `mobileLeft:10%` — 큰 차이). 하지만 실제 렌더링 컴포넌트
`HomeTourStage.tsx`는 뷰포트와 무관하게 항상 `product.position.left`/`top`
(데스크톱 값)만 사용해서, 모바일에서 마커가 관리자가 의도한 위치가 아니라
데스크톱 위치로 잘못 표시된다. 관리자 전수 검수 중 발견한 버그.

**이미 완료된 부분(건드리지 말 것)**:
- `client/src/hooks/useHomeNavigation.ts`: 반환 객체에 `isMobileViewport`
  (기존 `useIsMobile()` 훅 결과, 768px 기준) 추가 완료.
- `client/src/pages/Home.tsx`: `<HomeTourStage>`에 `isMobileViewport={nav.isMobileViewport}`
  prop 전달 추가 완료.

## 남은 작업 — `client/src/components/home/HomeTourStage.tsx`만 수정
1. `HomeTourStageProps` 인터페이스에 `isMobileViewport: boolean;` 추가
   (`markerFrame` 다음 줄, `sceneMotion` 전).
2. 함수 시그니처의 destructured props에도 `isMobileViewport`를 받도록 추가.
3. `positionStyle` 계산부(약 143~147줄 근처, `left: product.position.left, top: product.position.top`
   부분)를 다음 로직으로 교체: `isMobileViewport`가 true이고
   `product.position.mobileLeft`/`mobileTop`이 존재하면 그 값을 쓰고,
   아니면 기존 desktop `left`/`top`을 그대로 쓰는 폴백.
   예:
   ```ts
   const left = isMobileViewport && product.position.mobileLeft ? product.position.mobileLeft : product.position.left;
   const top = isMobileViewport && product.position.mobileTop ? product.position.mobileTop : product.position.top;
   ```
4. 다른 로직(팬/줌, 마커 클릭, 툴팁 등)은 절대 건드리지 말 것 — 이 한 부분만
   수정.

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- 데스크톱 위치는 기존과 동일하게 동작하는지(회귀 없음), 모바일 뷰포트에서
  `mobileLeft`/`mobileTop`이 있는 제품은 그 값을 쓰는지 코드 리뷰로 확인
- Git 상태 확인 후 커밋(푸시는 하지 말 것 — 별도로 진행)
