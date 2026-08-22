# 제품 설계 보드 패널 — 확대/축소/초기화/리사이즈 기능 복원

## 배경
사용자가 Manus에서 원본으로 만든 전체 파일(export)을 다시 받아 대조한 결과,
현재 코드는 원본 대비 **패널 축소/확대/초기화 버튼과 실제 크기조절 기능이
제거된 상태**임이 확인됐다(CSS는 대부분 살아있고 JS 상태/핸들러만 빠짐 —
`const [panelScale] = useState(1)`처럼 setter 없이 값이 고정되어 있음).
아래 원본 코드를 정확히 기준 삼아 복원한다. **로직을 새로 설계하지 말고
아래 제공된 코드를 그대로 이식할 것** — 원본 그대로 복원하는 작업이다.

## 작업

### 1. `client/src/pages/Home.tsx` — state를 진짜 useState로 복원
```ts
const [panelScale, setPanelScale] = useState(1);
const [panelSize, setPanelSize] = useState({ width: 312, height: 0 });
```
(기존 `const [panelScale] = useState(1);` / `const [panelSize] = useState({ width: 312, height: 0 });`를
대체 — setter 이름만 추가하는 것)

`panelInteractionRef`의 타입 정의에 `bounds?: { left: number; right: number; top: number; bottom: number }`
필드 추가.

### 2. `client/src/pages/Home.tsx` — 드래그/리사이즈 핸들러를 named function으로 분리 후 원본 로직으로 교체
현재 JSX 안에 인라인으로 박혀있는 `onBeginPanelDrag`/`onUpdatePanelDrag`/
`onEndPanelDrag`/`onBeginPanelResize`를 삭제하고, 컴포넌트 함수 본문 상단(다른
핸들러들과 같은 위치)에 아래 named function들을 추가한 뒤 JSX에서는
`onBeginPanelDrag={beginPanelDrag}` 식으로 참조만 하도록 바꿀 것:

```ts
const beginPanelDrag = (event: React.PointerEvent<HTMLDivElement>) => {
  if (event.button !== 0 || (event.target instanceof HTMLElement && event.target.closest("button"))) return;
  const panel = event.currentTarget.closest(".rental-panel");
  const bounds = panel instanceof HTMLElement ? panel.getBoundingClientRect() : undefined;
  panelInteractionRef.current = { mode: "drag", startX: event.clientX, startY: event.clientY, originX: panelOffset.x, originY: panelOffset.y, originWidth: panelSize.width, originHeight: panelSize.height, bounds: bounds ? { left: bounds.left, right: bounds.right, top: bounds.top, bottom: bounds.bottom } : undefined };
  setIsPanelDragging(true);
  event.currentTarget.setPointerCapture(event.pointerId);
};

const beginPanelResize = (event: React.PointerEvent<HTMLDivElement>) => {
  if (event.button !== 0) return;
  const currentHeight = panelSize.height || Math.max(420, window.innerHeight - 192);
  panelInteractionRef.current = { mode: "resize", startX: event.clientX, startY: event.clientY, originX: panelOffset.x, originY: panelOffset.y, originWidth: panelSize.width, originHeight: currentHeight };
  setIsPanelDragging(true);
  event.currentTarget.setPointerCapture(event.pointerId);
};

const updatePanelDrag = (event: React.PointerEvent<HTMLDivElement>) => {
  const interaction = panelInteractionRef.current;
  if (!interaction) return;
  if (interaction.mode === "resize") {
    const maxWidth = Math.max(320, Math.min(560, window.innerWidth - 24));
    const maxHeight = Math.max(500, Math.min(820, window.innerHeight - 92));
    setPanelSize({
      width: Math.max(260, Math.min(maxWidth, interaction.originWidth + event.clientX - interaction.startX)),
      height: Math.max(390, Math.min(maxHeight, interaction.originHeight + event.clientY - interaction.startY)),
    });
    return;
  }
  const bounds = interaction.bounds;
  const rawDeltaX = event.clientX - interaction.startX;
  const rawDeltaY = event.clientY - interaction.startY;
  const keepVisible = window.innerWidth < 700 ? 16 : 24;
  const deltaX = bounds ? Math.max(keepVisible - bounds.left, Math.min(window.innerWidth - keepVisible - bounds.right, rawDeltaX)) : rawDeltaX;
  const deltaY = bounds ? Math.max(keepVisible - bounds.top, Math.min(window.innerHeight - keepVisible - bounds.bottom, rawDeltaY)) : rawDeltaY;
  setPanelOffset({ x: interaction.originX + deltaX, y: interaction.originY + deltaY });
};

const endPanelDrag = () => { panelInteractionRef.current = null; setIsPanelDragging(false); };

const resetPanelLayout = () => {
  setPanelOffset({ x: 0, y: 0 });
  setPanelSize({ width: 312, height: 0 });
  setPanelScale(1);
};
```

기존 JSX의 `onBeginPanelDrag`/`onUpdatePanelDrag`/`onEndPanelDrag`/`onBeginPanelResize` prop
전달부는 각각 `beginPanelDrag`/`updatePanelDrag`/`endPanelDrag`/`beginPanelResize`
참조로 교체.

### 3. `client/src/pages/Home.tsx` — 패널 화면 밖 이탈 방지 useEffect 추가
`focusedProduct`/`isPanelDragging` 등을 다루는 다른 useEffect들 근처에 추가:
```ts
useEffect(() => {
  if (!focusedProduct || isPanelDragging) return;
  const frame = window.requestAnimationFrame(() => {
    const panel = document.querySelector(".rental-panel");
    if (!(panel instanceof HTMLElement)) return;
    const margin = window.innerWidth < 700 ? 12 : 20;
    const rect = panel.getBoundingClientRect();
    const correctionX = Math.max(margin - rect.left, Math.min(window.innerWidth - margin - rect.right, 0));
    const correctionY = Math.max(margin - rect.top, Math.min(window.innerHeight - margin - rect.bottom, 0));
    if (correctionX || correctionY) setPanelOffset((current) => ({ x: current.x + correctionX, y: current.y + correctionY }));
  });
  return () => window.cancelAnimationFrame(frame);
}, [focusedProduct, isPanelDragging, panelScale, panelSize.height, panelSize.width]);
```

### 4. `client/src/components/home/ProductDetailPanel.tsx` — 헤더 UI 복원
`ProductDetailPanelProps`에 아래 4개 콜백 prop 추가:
```ts
onZoomOut: () => void;
onZoomIn: () => void;
onResetPanel: () => void;
```
(`onClosePanel`은 이미 있음 — 그대로 재사용)

`import { ArrowUpRight, Check, Maximize2, Minimize2, Plus, Sparkles, X } from "lucide-react";`로
`Sparkles`, `RotateCcw` 추가(`RotateCcw`는 새로 import 필요).

현재 `<div className="panel-drag-handle" onPointerDown={onBeginPanelDrag} ...><span className="drag-pill" /><small>드래그하여 패널 위치 이동</small></div>`
블록을 아래 구조로 교체(원본 그대로):
```tsx
<div
  className="panel-head"
  role="group"
  aria-label="헤더를 드래그해서 제품 설계 보드 이동"
  onPointerDown={onBeginPanelDrag}
  onPointerMove={onUpdatePanelDrag}
  onPointerUp={onEndPanelDrag}
  onPointerCancel={onEndPanelDrag}
>
  <div className="panel-drag-handle">
    <span className="panel-kicker"><Sparkles size={14} /> 제품 설계 보드</span>
  </div>
  <div className="panel-head-actions" onPointerDown={(event) => { event.stopPropagation(); }}>
    <button type="button" onClick={(event) => { event.stopPropagation(); onZoomOut(); }} aria-label="제품 설계 보드 축소"><Minimize2 size={15} /></button>
    <button type="button" onClick={(event) => { event.stopPropagation(); onZoomIn(); }} aria-label="제품 설계 보드 확대"><Maximize2 size={15} /></button>
    <button type="button" onClick={(event) => { event.stopPropagation(); onResetPanel(); }} aria-label="제품 설계 보드 위치와 크기 초기화"><RotateCcw size={15} /></button>
    <button type="button" onClick={(event) => { event.stopPropagation(); onClosePanel(); }} aria-label="제품 정보 닫기"><X size={17} /></button>
  </div>
</div>
<div
  className="panel-resize-handle"
  onPointerDown={onBeginPanelResize}
  onPointerMove={onUpdatePanelDrag}
  onPointerUp={onEndPanelDrag}
  onPointerCancel={onEndPanelDrag}
  role="slider"
  aria-label="제품 설계 보드 크기 조절"
  aria-valuemin={260}
  aria-valuemax={560}
/>
```
(기존 헤더의 `panel-close` 버튼(`X` 아이콘 단독)은 위 `panel-head-actions` 안의
닫기 버튼으로 대체되므로 중복되지 않게 기존 별도 닫기 버튼은 제거할 것 —
`panel-header`의 `<button className="panel-close" ...>` 부분 확인 후 정리.)

### 5. `client/src/pages/Home.tsx` — ProductDetailPanel 호출부에 새 prop 연결
```tsx
onZoomOut={() => setPanelScale((value) => Math.max(.88, Number((value - .06).toFixed(2))))}
onZoomIn={() => setPanelScale((value) => Math.min(1.16, Number((value + .06).toFixed(2))))}
onResetPanel={resetPanelLayout}
```

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 기존 admin/consultations 관련 테스트 회귀 없는지 확인(이 작업은 Home.tsx의
  패널 관련 로직만 건드림, 다른 기능과 무관)
- Git 상태 확인 후 커밋(푸시는 하지 말 것)
