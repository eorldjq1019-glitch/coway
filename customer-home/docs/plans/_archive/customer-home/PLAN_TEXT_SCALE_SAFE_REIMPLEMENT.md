# 투어 화면 글자크기(돋보기) 기능 재도입 — 다이얼로그/패널 콘텐츠에만 안전하게 스코프

## 배경
직전에 `document.documentElement.style.zoom`(또는 `.home-tour`에 `zoom:1`)으로
페이지 전체를 확대하는 방식을 썼다가, `zoom`이 `position: fixed` 자식의
기준점을 바꿔버려서 마커/미니맵/패널이 깨지는 문제로 완전히 제거했다
(`PLAN_TEXT_SCALE_REVERT.md` 참고).

사용자가 기능 자체는 다시 원해서, **좌표 계산이 전혀 없는 안전한 영역에만
국한**해서 재구현한다:
- **다이얼로그 콘텐츠**(`.consult-dialog` 클래스 — `ConsultDialog`,
  `PlanSummaryDialog`(`consult-dialog summary-dialog` 같이 씀),
  `PlanShareDialog`, `BookingDialog`, `OtherHomeModals.tsx`의 여러
  다이얼로그들이 전부 이 클래스를 공유): 전부 Radix Dialog가
  `document.body`에 포탈로 렌더링하고, 안에 좌표 기반 드래그/리사이즈 로직이
  전혀 없다(버튼 클릭, 폼 입력뿐). `.consult-dialog` 자신은 `position: fixed`로
  화면 중앙에 고정돼 있지만, **자기 자신의 위치는 `zoom`의 영향을 안 받고**
  (zoom은 자기 자신이 아니라 자식 요소의 fixed 기준점만 바꾸므로), 안에
  `position: fixed`인 자식이 없으므로 안전하다.
- **`ProductDetailPanel`의 스크롤 콘텐츠 영역**(`.panel-content-interactive`
  — `.rental-panel` 전체가 아니라 그 안의 콘텐츠 부분만): 드래그 핸들
  (`.panel-head`)과 리사이즈 핸들(`.panel-resize-handle`)은
  `.panel-content-interactive`의 형제 요소라서 영향받지 않는다.
  `.panel-content-interactive` 자체는 좌표 계산 없이 클릭/스크롤만 처리한다
  (`client/src/components/home/ProductDetailPanel.tsx` 86번째 줄
  `onPointerDown={(event) => event.stopPropagation()}`로 이미 드래그 전파를
  막고 있음 — 좌표 로직 없음 확인됨).

**절대 건드리면 안 되는 영역**(이전 버그의 원인, 이번에도 스코프에 포함하지
말 것): `.home-tour` 전체, `.tour-header`, `.rental-panel`(패널 전체 —
콘텐츠만), `.panel-head`, `.panel-resize-handle`, `.rental-planner`,
`.home-minimap`/`.minimap-trigger`/`.minimap-popover`, `.appliance-card`
(마커).

## 작업

### 1. `client/src/hooks/useTextScale.ts` 새로 생성
이전과 다르게 `document.documentElement.style.zoom`을 건드리지 않고, CSS
변수만 설정한다:
```ts
import { useCallback, useEffect, useState } from "react";

const STEPS = [1, 1.1, 1.2, 1.3] as const;
const STORAGE_KEY = "rental-home-text-scale";

export function useTextScale() {
  const [scale, setScale] = useState<number>(() => {
    try {
      const stored = Number(window.localStorage.getItem(STORAGE_KEY));
      return STEPS.includes(stored as (typeof STEPS)[number]) ? stored : 1;
    } catch {
      return 1;
    }
  });

  useEffect(() => {
    document.documentElement.style.setProperty("--dialog-text-scale", String(scale));
    try { window.localStorage.setItem(STORAGE_KEY, String(scale)); } catch { /* ignore */ }
  }, [scale]);

  const increase = useCallback(() => {
    setScale((current) => {
      const index = STEPS.indexOf(current as (typeof STEPS)[number]);
      return STEPS[Math.min(STEPS.length - 1, index + 1)];
    });
  }, []);

  const decrease = useCallback(() => {
    setScale((current) => {
      const index = STEPS.indexOf(current as (typeof STEPS)[number]);
      return STEPS[Math.max(0, index - 1)];
    });
  }, []);

  return { scale, increase, decrease, canIncrease: scale !== STEPS[STEPS.length - 1], canDecrease: scale !== STEPS[0] };
}
```
(핵심 차이: `document.documentElement.style.zoom` 대신
`--dialog-text-scale`라는 이름의 CSS 커스텀 프로퍼티만 `html`에 설정 — 이
자체로는 아무 것도 확대하지 않고, 이 변수를 실제로 읽어서 `zoom`을 적용하는
CSS 규칙은 아래 3번에서 다이얼로그/패널 콘텐츠에만 한정해서 건다.)

### 2. `client/src/components/home/TextSizeControl.tsx` 새로 생성
이전과 동일(변경 없음):
```tsx
import { Minus, Plus } from "lucide-react";
import { useTextScale } from "@/hooks/useTextScale";

export function TextSizeControl() {
  const { increase, decrease, canIncrease, canDecrease } = useTextScale();
  return (
    <div className="text-size-control" role="group" aria-label="글자 크기 조절">
      <button type="button" onClick={decrease} disabled={!canDecrease} aria-label="글자 크기 줄이기">
        <Minus size={13} />
      </button>
      <span aria-hidden="true">가</span>
      <button type="button" onClick={increase} disabled={!canIncrease} aria-label="글자 크기 키우기">
        <Plus size={13} />
      </button>
    </div>
  );
}
```

### 3. CSS 추가 (`client/src/index.css`)
`--dialog-text-scale` 변수를 실제로 적용하는 규칙을 **다이얼로그와 패널
콘텐츠에만** 추가할 것 — `:root`나 `.home-tour`, `body`에는 절대 걸지 말 것:
```css
.consult-dialog, .panel-content-interactive { zoom: var(--dialog-text-scale, 1); }
```
`.minimap-trigger` 규칙 근처에 이전과 동일한 트리거 버튼 스타일도 추가:
```css
.text-size-control { display: flex; align-items: center; gap: 2px; height: 30px; padding: 0 6px; border: 1px solid rgba(255,255,255,.28); border-radius: 15px; background: rgba(28,27,21,.16); color: #fff; backdrop-filter: blur(10px); }
.text-size-control span { font-size: 10px; font-weight: 700; opacity: .7; }
.text-size-control button { display: grid; place-items: center; width: 18px; height: 18px; border: 0; background: transparent; color: #fff; }
.text-size-control button:disabled { opacity: .3; cursor: default; }
.text-size-control button:not(:disabled):hover { opacity: .8; }
```

### 4. `client/src/pages/Home.tsx` 배치
`import { TextSizeControl } from "@/components/home/TextSizeControl";` 추가.
`.header-actions` 안, `<HomeMinimap ... />` 다음·`<button
className="help-button">` 이전에 `<TextSizeControl />` 추가(이전과 동일한
위치).

## 검증 (매우 중요 — 반드시 다 확인할 것)
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 로컬 dev 서버에서:
  1. "가 -/+"로 글자를 키운 뒤 방 장면의 "+" 마커가 여전히 정확한 위치에서
     클릭되는지(전혀 안 튀는지)
  2. 같은 상태에서 미니맵 트리거/팝오버가 정상 위치에 뜨는지
  3. 같은 상태에서 장면 드래그 팬(pan)이 정상 작동하는지
  4. 같은 상태에서 `ProductDetailPanel`을 열어서 (a) 헤더를 드래그해서
     옮길 수 있는지(안 튀는지), (b) 리사이즈 핸들이 정상 작동하는지,
     (c) 패널 안 텍스트(스펙, 옵션 버튼 라벨 등)가 실제로 커지는지
  5. "플랜 검토"(PlanSummaryDialog) 등 다이얼로그를 열어서 안 텍스트가
     커지는지, 다이얼로그 자체 위치는 화면 중앙에 정상적으로 고정돼 있는지
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
