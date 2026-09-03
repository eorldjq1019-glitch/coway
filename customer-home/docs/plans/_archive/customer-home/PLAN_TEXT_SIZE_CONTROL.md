# 글자크기 조절(돋보기) 기능 추가 — customer-home

## 배경
사용자가 화면 전체 글자 크기를 키우고 줄일 수 있는 접근성 기능을 요청.
이 코드베이스는 전부 `px` 단위로 폰트 크기를 하드코딩하고 있어서(`rem` 기반이
아님) `html { font-size }`만 바꾸는 방식으로는 효과가 없다. 대신 CSS
`zoom` 속성(Chrome/Edge/Safari 최신 버전 지원, 텍스트뿐 아니라 레이아웃
전체를 비율대로 확대/축소 — 브라우저 자체 줌과 동일한 원리)을 `html`
요소에 적용하는 방식을 쓴다. 대규모 `px`→`rem` 리팩터링은 이번 요청 범위를
크게 벗어나므로 하지 않는다.

## 작업

### 1. 새 훅 `client/src/hooks/useTextScale.ts` 생성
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
    document.documentElement.style.zoom = String(scale);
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

### 2. 새 컴포넌트 `client/src/components/home/TextSizeControl.tsx` 생성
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

### 3. `client/src/pages/Home.tsx`에 배치
`import { TextSizeControl } from "@/components/home/TextSizeControl";` 추가.
`.header-actions` 안, `<HomeMinimap ... />` 다음(215번째 줄 근처 — 최근 미니맵
작업으로 옮겨진 위치 기준)·`<button className="help-button">` 이전에
`<TextSizeControl />`을 추가할 것.

### 4. CSS 추가 (`client/src/index.css`, `.minimap-trigger` 규칙 근처에 추가)
```css
.text-size-control { display: flex; align-items: center; gap: 2px; height: 30px; padding: 0 6px; border: 1px solid rgba(255,255,255,.28); border-radius: 15px; background: rgba(28,27,21,.16); color: #fff; backdrop-filter: blur(10px); }
.text-size-control span { font-size: 10px; font-weight: 700; opacity: .7; }
.text-size-control button { display: grid; place-items: center; width: 18px; height: 18px; border: 0; background: transparent; color: #fff; }
.text-size-control button:disabled { opacity: .3; cursor: default; }
.text-size-control button:not(:disabled):hover { opacity: .8; }
```

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 로컬 dev 서버에서: (1) 헤더의 "가 -/+" 버튼을 눌러 화면 전체(텍스트+레이아웃)가
  단계적으로 커지고 작아지는지, (2) 최대/최소 단계에서 버튼이 비활성화되는지,
  (3) 새로고침해도 마지막으로 선택한 크기가 유지되는지(localStorage) 확인
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
