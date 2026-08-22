# 데스크톱 제품 설계 보드 리사이즈/드래그 + 요약 다이얼로그 잘림/작은 글씨 수정

## 배경 (근본 원인 확인됨)

### A. 리사이즈 핸들이 작동 안 함
`client/src/components/home/ProductDetailPanel.tsx`의 `panelStyle`이 `--panel-width`,
`--panel-height` CSS 커스텀 프로퍼티를 세팅하지만, CSS 어디에도 이 두 변수를
**읽는 규칙이 없다** (`--panel-x`/`--panel-y`/`--panel-scale`은 `HomeUx.css`의
`.panel-interactive { transform: translate3d(var(--panel-x), var(--panel-y), 0)
scale(var(--panel-scale)); }`에서 소비되지만 width/height는 아무도 안 씀).
`.rental-panel`은 `client/src/index.css` 35번째 줄 근처에
`width: 312px`로 고정, 높이는 `top: 86px; bottom: 106px;`로 간접 결정되는
고정값이라 리사이즈 드래그로 `panelSize` state가 바뀌어도 화면엔 아무 변화가
없다. (이전에 있었던 `--panel-offset-x`→`--panel-x` 이름 불일치 드래그 버그와
동일한 유형의 버그.)

### B. 브라우저 줌/창 크기 변경 시 패널이 화면 밖으로 나감
`client/src/pages/Home.tsx`의 자동 보정 `useEffect`(168번째 줄 근처, "패널이
화면 밖으로 나가면 위치 보정")는 `focusedProduct`/`isPanelDragging`/`panelScale`/
`panelSize` 변경에만 반응하고 **`window`의 `resize` 이벤트에는 반응하지 않는다.**
브라우저 페이지 줌(Ctrl+스크롤 등)은 대부분 브라우저에서 `resize` 이벤트를
발생시키므로, 줌을 바꿔도 이 보정 로직이 재실행되지 않아 패널이 뷰포트 밖으로
튀어나간 채로 방치된다.

### C. 다이얼로그(요약/상담)가 데스크톱에서도 잘림
`client/src/index.css`의 `.summary-dialog`/`.consult-dialog`에 대한
`max-height`+`overflow-y:auto` 규칙은 **`@media (max-width: 700px)` 안에만
존재**(105, 110번째 줄 근처). 기본 shadcn `DialogContent`
(`client/src/components/ui/dialog.tsx` 127번째 줄)는 `max-h`/`overflow` 자체가
전혀 없다. 그래서 데스크톱 100% 배율에서도 선택 제품이 많아 콘텐츠가 길어지면
다이얼로그가 뷰포트보다 커져서 위아래로 그대로 잘린다(스크린샷 확인됨).

### D. 요약 다이얼로그 글씨가 너무 작음
`.summary-product`, `.summary-conditions`, `.summary-tabs` 등의 폰트 크기가
8~11px로, 앱 전체가 쓰는 작은 타이포 스케일을 그대로 따르고 있다. 사용자가
이 다이얼로그에 한해 가독성 문제를 지적했으므로 이 다이얼로그 범위 안에서만
1~2px씩 키운다(전역 타입 스케일은 건드리지 말 것).

## 작업

### 1. 리사이즈 실제 반영 (`client/src/index.css`)
35번째 줄 근처 `.rental-panel { position: fixed; ...; width: 312px; ...}`에서
`width: 312px`를 `width: var(--panel-width, 312px);`로 바꾸고, 같은 규칙에
`height: var(--panel-height, auto);`를 추가할 것 (기존 `top`/`bottom`이 이미
있으니 `height`가 `auto`가 아닐 때만 `bottom`을 무시하도록 `height`를 명시적으로
지정하면 브라우저가 자동으로 `bottom`보다 `height`를 우선 적용한다 — 별도
`bottom` 제거는 하지 말 것, `height` auto일 때의 기본 동작을 보존하기 위함).

### 2. 브라우저 줌/창 크기 변경 시 패널 재보정 (`client/src/pages/Home.tsx`)
기존 자동 보정 `useEffect`(168번째 줄 근처) 안의 보정 로직 함수를 그대로 두되,
같은 컴포넌트에 새 `useEffect`를 추가해서 `window`의 `resize` 이벤트가 발생하면
동일한 보정 로직을 실행하도록 만들 것. 가장 간단한 방법: 기존 보정 로직을 함수로
분리(`correctPanelPosition` 같은 이름)해서 기존 `useEffect`와 새
`useEffect(() => { window.addEventListener("resize", correctPanelPosition); return
() => window.removeEventListener("resize", correctPanelPosition); }, [])`
양쪽에서 재사용. 리사이즈 시 `panelSize`의 `width`/`height`도 현재 뷰포트보다
크면 줄여야 하므로, 보정 함수에 다음도 추가:
```ts
setPanelSize((current) => {
  if (!current.width && !current.height) return current;
  const maxWidth = Math.max(260, Math.min(560, window.innerWidth - 24));
  const maxHeight = Math.max(390, Math.min(820, window.innerHeight - 92));
  const width = current.width ? Math.min(current.width, maxWidth) : current.width;
  const height = current.height ? Math.min(current.height, maxHeight) : current.height;
  return width === current.width && height === current.height ? current : { width, height };
});
```
(리사이즈 클램프 로직에 이미 쓰인 `maxWidth`/`maxHeight` 계산 방식과 동일하게
맞출 것 — `updatePanelDrag`의 resize 분기 참고.)

### 3. 다이얼로그 데스크톱 잘림 수정 (`client/src/index.css`)
`.summary-dialog`/`.consult-dialog`의 `max-height`+`overflow-y:auto` 규칙을
모바일 미디어쿼리 밖, **기본(전역) 스코프**에도 추가할 것:
```css
.consult-dialog { max-height: calc(100dvh - 48px); overflow-y: auto; }
.summary-dialog { max-height: min(860px, calc(100dvh - 48px)); overflow-y: auto; }
```
(기존 모바일 전용 규칙은 그대로 두고, 이 기본 규칙이 데스크톱/태블릿에서도
적용되게 하는 것 — 모바일 미디어쿼리 규칙이 나중에 캐스케이드되어 더 타이트한
`env(safe-area-inset-bottom)` 계산으로 덮어쓰는 구조는 유지.)

### 4. 요약 다이얼로그 글씨 키우기 (`client/src/index.css`, `.summary-dialog`
관련 셀렉터 한정)
`.summary-product small/b/em`, `.summary-conditions small/b`,
`.summary-tabs button`의 `font-size`를 기존 값에서 1~2px씩 올릴 것 (예: 8px→10px,
9px→11px, 10px→12px 식). 정확한 현재 값은 `grep -n "summary-product\|summary-conditions\|summary-tabs" client/src/index.css`로 확인 후 조정. 다른 다이얼로그(부킹/공유 등)나 앱 전역 폰트는 건드리지 말 것 — `.summary-dialog`/`.summary-*` 클래스 범위로 한정.

### 5. 드래그 사각지대 확인
`.panel-head`(헤더 행 전체)에 `onPointerDown={onBeginPanelDrag}`가 이미
걸려 있어 이론상 헤더 전체(제목 텍스트뿐 아니라 여백 포함)에서 드래그가
가능해야 한다. 로컬 dev 서버로 실제 확인해서:
- 헤더 행 전체(아이콘 버튼 제외 모든 영역)에서 드래그가 잘 되면 이 항목은
  손대지 말 것(이미 정상).
- 만약 실제로 안 되면 원인(예: `.panel-drag-handle`이 헤더 폭을 다 못 채우는
  CSS 문제)을 찾아서 그 부분만 수정. 본문 콘텐츠 영역(`panel-content-interactive`)은
  스크롤/버튼 클릭이 우선이므로 거기까지 드래그 영역을 넓히지는 말 것.

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 로컬 dev 서버(`PORT=3000 npx tsx watch server/_core/index.ts`)로 브라우저에서
  실제 확인: (1) 패널 우하단 리사이즈 핸들 드래그 시 패널 크기가 실제로
  바뀌는지, (2) Ctrl+마우스휠로 브라우저 줌을 80%/120% 등으로 바꿔도 패널이
  화면 밖으로 안 나가는지, (3) "플랜 검토" 다이얼로그가 데스크톱 100% 배율에서
  선택 제품 여러 개 넣었을 때 잘리지 않고 스크롤되는지, (4) 요약 다이얼로그
  글씨가 커졌는지
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
