# 글자크기(돋보기) 기능이 마커 "+"버튼/미니맵의 좌표 계산을 깨뜨리는 문제 수정

## 배경 (근본 원인)
`client/src/hooks/useTextScale.ts`가 `document.documentElement.style.zoom`을
직접 조작해서 페이지 전체(레이아웃+텍스트)를 확대/축소한다. 문제는 이
CSS `zoom`이 `html` 전체에 걸리는데, 같은 화면 안의 인터랙티브 요소들이
포인터 좌표(`event.clientX`/`event.clientY`, `getBoundingClientRect()`)를
직접 계산해서 위치를 잡는 로직을 갖고 있다는 점이다:
- 방 장면의 제품 마커("+"버튼, `.appliance-card`)와 장면 팬(pan) 로직
  (`client/src/pages/Home.tsx`의 `onBeginScenePan`/`onUpdateScenePan`,
  `client/src/hooks/useHomeNavigation.ts`의 `getCoverFrame` 기반 좌표 계산)
- `ProductDetailPanel`의 드래그/리사이즈(`client/src/pages/Home.tsx`의
  `updatePanelDrag`)가 `transform: scale(var(--panel-scale))`와 결합된 상태에서
  `clientX`/`clientY`를 직접 사용
- `HomeMinimap`의 트리거 버튼이 Radix Popover(Floating UI 기반 위치 계산)를
  쓰는데, 트리거의 `getBoundingClientRect()`를 `zoom`이 걸린 상태에서 측정하면
  팝오버 위치 계산이 어긋날 수 있음

`zoom`이 걸리면 이 좌표 기반 계산들이 확대/축소 배율만큼 어긋나서, 마커가
엉뚱한 곳에 붙거나("튀어나가거나 모여듦") 미니맵 팝오버 위치가 깨지는
증상으로 나타난다.

## 목표
텍스트 확대/축소 기능 자체는 유지하되, **좌표 계산이 일어나는 인터랙티브
영역(장면 투어 전체)만 항상 100% 배율로 고정**해서 좌표 버그를 원천
차단한다. 실제로 화면에 밀도 높은 텍스트가 많은 다이얼로그(Radix Dialog는
`document.body`에 별도로 포탈되므로 이 규칙과 무관하게 계속 확대/축소된다)는
영향받지 않는다.

## 작업 (`client/src/index.css`)
`.home-tour` 규칙 근처(파일 앞부분, `.home-tour { position: relative;
min-height: 100dvh; ... }`)에 아래 규칙을 추가:
```css
.home-tour { zoom: 1; }
```
(CSS `zoom`은 조상에서 걸린 배율과 무관하게 자신을 기준으로 절대 배율을
다시 설정하므로, 상위 `html`에 어떤 배율이 걸려 있든 `.home-tour`
서브트리 전체는 항상 100%로 렌더링되어 포인터 좌표 계산이 항상 1:1로
정확하게 맞는다. `.home-tour` 안에는 장면 마커, 패널 드래그/리사이즈,
미니맵 트리거, 하단 플랜바가 전부 포함돼 있으므로 이 한 줄로 관련 버그가
전부 해결된다.)

`.rental-panel`/`.rental-planner`/`.appliance-card`/`.home-minimap`
같은 `.home-tour` 하위 요소들의 텍스트가 더 이상 전역 돋보기 기능의
영향을 안 받게 되는데, 이는 의도된 트레이드오프다 — 특히
`ProductDetailPanel`은 이미 자체 확대/축소 버튼(`onZoomIn`/`onZoomOut`,
`--panel-scale`)이 있어서 별도 확대 수단이 있다.

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 로컬 dev 서버에서: (1) 헤더의 "가 -/+"로 글자를 키운 상태에서 방 장면의
  "+" 마커를 클릭했을 때 정확히 그 위치에서 반응하는지(엉뚱한 곳으로
  튀지 않는지), (2) 같은 상태에서 미니맵 트리거를 클릭했을 때 팝오버가
  트리거 바로 아래에 정확히 붙어서 뜨는지, (3) 장면을 드래그로 팬(pan)했을
  때 정상적으로 따라 움직이는지, (4) 확대 안 한 기본 상태(100%)에서는
  기존과 동일하게 작동하는지 확인
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
