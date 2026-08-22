# 모바일 실사용 버그 5건 수정

## 배경
사용자가 실기기에서 발견한 버그 + 코드 리뷰로 원인까지 확인 완료. 전부
`client/src/index.css` 및 관련 컴포넌트 파일 수정으로 해결한다.

**주의**: `PLAN_DEAD_CODE.md`가 동시에 진행 중이지만 그건 `server/db/*.ts`만
건드리므로 이 작업(클라이언트 CSS/컴포넌트)과 파일이 겹치지 않는다.

## 버그 1 — 주방·욕실에서 제품 마커("+" 버튼)가 모바일에서 안 보임
`client/src/index.css`에 다음 규칙이 있다(대략 202~203줄 근처, `@media (max-width: 700px)` 블록 안):
```css
.scene-bathroom .appliance-card { display: none; }
.scene-kitchen .appliance-card { display: none; }
```
이 두 줄이 주방/욕실 마커 전체를 숨긴다. 다른 방(living, bedroom 등)은 이런
규칙이 없어서 마커가 정상 표시된다 — 의도적 설계로 보이지 않는 불일치다.
**이 두 줄을 삭제할 것.**

## 버그 2 — 방 끝까지 안 갔는데 옆방으로 넘어감
`client/src/pages/Home.tsx`의 `onEndScenePan` 핸들러(약 187~197줄)가 스와이프
거리(`SWIPE_THRESHOLD = 70`)만 보고 즉시 `nav.moveSpatially`를 호출한다.
현재 팬 위치가 이미 한계(`nav.scenePanLimits`)에 도달했는지는 전혀 확인하지
않는다. 그래서 방 안에서 아직 더 팬 할 수 있는 상태인데도 큰 스와이프 한 번에
바로 옆방으로 이동해버린다.

**수정**: 방 이동은 "이미 팬 한계에 도달한 상태에서 그 방향으로 계속 스와이프"할
때만 트리거되도록 조건을 추가할 것. 구체적으로: `onUpdateScenePan`에서
클램프 전의(비클램프) 목표 위치를 계산해서, 그 값이 `scenePanLimits`를 넘어서는
정도(오버슈트)가 일정 임계값(예: 40px) 이상일 때만 방 이동을 허용. `nav.scenePan`
(현재 클램프된 상태)이 대략 한계값에 근접해 있는지(`Math.abs(nav.scenePan.x) >=
nav.scenePanLimits.x - 2` 등, 부동소수 오차 감안)도 같이 확인할 것.
`scenePanLimits.x`가 0인 방(팬 여지가 아예 없는 좁은 장면)은 기존처럼 스와이프
거리만으로 바로 이동해도 됨.
방향 부호(dx 양수/음수가 실제로 어느 쪽 팬 한계에 대응하는지)는
`nav.scenePan`/`onUpdateScenePan`의 클램프 로직(`Math.max(-limits.x, Math.min(limits.x, ...))`)을
정확히 읽고 판단할 것 — 틀리면 반대로 동작하니 신중하게.

## 버그 3 — 죽은 CSS 변수 `--mobile-left`/`--mobile-top`
`client/src/index.css` 205~206줄 근처:
```css
.scene-living .appliance-card { left: var(--mobile-left) !important; top: var(--mobile-top) !important; }
```
`--mobile-left`/`--mobile-top` CSS 커스텀 프로퍼티는 어디서도 JS로 설정되지
않는 죽은 코드다(확인 완료 — `client/src` 전체에서 이 두 변수를 inline style로
설정하는 곳이 없음). 최근 세션에서 `HomeTourStage.tsx`에 이미 JS 기반
`isMobileViewport` + `product.position.mobileLeft/mobileTop` 폴백 로직이 별도로
구현·검증되어 있으므로, 이 CSS 규칙은 완전히 불필요하다. **이 규칙 삭제.**
(`!important`로 값 없는 `var()`가 계산되면 브라우저는 해당 속성을
초기값으로 취급하거나 무효 처리하므로 실질적 악영향은 적었겠지만, 혼란을
주는 죽은 코드이니 정리.)

## 버그 4 — 상세 패널 "드래그하여 패널 위치 이동"이 모바일에서 안 먹힘
`client/src/index.css`에 `.rental-panel { touch-action: pan-y; }` (모바일
미디어쿼리, 101줄 근처)가 걸려있는데, 드래그 핸들
(`client/src/components/home/ProductDetailPanel.tsx`의 `.panel-drag-handle`)이
이 패널의 자식이라 브라우저 기본 세로 스크롤 제스처가 커스텀 드래그
포인터 이벤트를 가로챈다(`onPointerMove`가 중간에 끊김).
**수정**: `client/src/index.css`에 `.panel-drag-handle { touch-action: none; }`
규칙을 추가할 것(패널 나머지 영역의 스크롤은 유지되도록 핸들 요소에만 한정).

## 버그 5 — 하단 플랜바에서 공유/알림 아이콘이 텍스트·버튼과 겹침
`client/src/index.css` 64번째 줄 근처, 모바일 `.planner-notice` 규칙이
`position: absolute; right: 110px; bottom: calc(69px + env(safe-area-inset-bottom));`로
`.planner-action`(우측 상담신청 버튼, width 106px)과 겹치는 위치에 절대좌표로
얹혀있다. 실기기 스크린샷으로 텍스트/아이콘 겹침 확인됨.
**수정**: `.planner-notice`를 플랜바와 가로로 겹치지 않게 — 플랜바 **위쪽**에
뜨도록 위치를 바꿀 것(예: `bottom: calc(100% + 10px); right: 12px;` 형태로
`.rental-planner`를 기준으로 위에 띄우기). `client/src/components/home/PlannerBar.tsx`의
실제 DOM 구조(어느 요소의 자식으로 렌더링되는지)를 먼저 확인하고 좌표계에 맞게
계산할 것 — 부모가 `position: relative`가 아니면 절대좌표 기준점이 다른 곳일 수
있으니 확인 필수.

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- 각 CSS 수정이 다른 방/데스크톱 레이아웃에 영향 없는지(모바일 미디어쿼리
  안에서만 수정했는지) 확인
- Git 상태 확인 후 커밋(푸시는 하지 말 것)
