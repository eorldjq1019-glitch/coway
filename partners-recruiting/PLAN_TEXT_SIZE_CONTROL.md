# 글자크기 조절(돋보기) 기능 추가 — partners-recruiting

## 배경
customer-home과 동일한 요청 — 화면 전체 글자 크기를 키우고 줄이는 기능.
이 프로젝트도 `px` 단위로 폰트 크기가 하드코딩돼 있어 CSS `zoom` 속성을
`html`에 적용하는 방식을 쓴다(대규모 `rem` 리팩터링 없이).

## 작업

### 1. 새 훅 `client/src/hooks/useTextScale.ts` 생성
```ts
import { useCallback, useEffect, useState } from "react";

const STEPS = [1, 1.1, 1.2, 1.3] as const;
const STORAGE_KEY = "coway-partners-text-scale";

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
(customer-home에 추가한 동일 훅과 로직은 같되, `STORAGE_KEY`만 이 프로젝트
전용으로 다르게 — 두 앱이 별도 배포·별도 origin이라 localStorage 키가
겹쳐도 실제로는 문제 없지만, 혼동 방지를 위해 명확히 구분.)

### 2. 새 컴포넌트 `client/src/components/TextSizeControl.tsx` 생성
```tsx
import { Minus, Plus } from "lucide-react";
import { useTextScale } from "@/hooks/useTextScale";

export function TextSizeControl() {
  const { increase, decrease, canIncrease, canDecrease } = useTextScale();
  return (
    <div className="text-size-control" role="group" aria-label="글자 크기 조절">
      <button type="button" onClick={decrease} disabled={!canDecrease} aria-label="글자 크기 줄이기">
        <Minus size={12} />
      </button>
      <span aria-hidden="true">가</span>
      <button type="button" onClick={increase} disabled={!canIncrease} aria-label="글자 크기 키우기">
        <Plus size={12} />
      </button>
    </div>
  );
}
```

### 3. 3개 페이지 헤더에 배치
- `client/src/pages/Home.tsx` 96번째 줄 근처 `<a className="coway-logo">...</a>`
  다음, `<button type="button" className="share-button" ...>` 이전에
  `<TextSizeControl />` 추가.
- `client/src/pages/Strength.tsx`도 동일하게 `<a className="coway-logo">...</a>`
  다음, share-button 이전에 추가.
- `client/src/pages/Apply.tsx` 90번째 줄 근처
  `<header className="apply-header">...<span className="coway-logo">...</span></header>`에서는
  `share-button`이 없으므로 `<span className="coway-logo">...</span>` 바로
  다음에 추가.

각 파일 상단에 `import { TextSizeControl } from "@/components/TextSizeControl";`
추가.

### 4. CSS 추가 (`client/src/index.css`, `.coway-logo` 관련 규칙 근처)
```css
.text-size-control { display: flex; align-items: center; gap: 2px; height: 26px; padding: 0 6px; border: 1px solid #d8e3e8; border-radius: 13px; background: #fff; color: #22a9df; }
.text-size-control span { font-size: 9px; font-weight: 700; opacity: .7; }
.text-size-control button { display: grid; place-items: center; width: 16px; height: 16px; border: 0; background: transparent; color: #22a9df; }
.text-size-control button:disabled { opacity: .3; cursor: default; }
.text-size-control button:not(:disabled):hover { opacity: .8; }
```
(색상은 기존 `.coway-logo`의 브랜드 파랑 `#22a9df` 톤에 맞춤.)

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- 로컬 dev 서버에서 소개(`/`)/특장점(`/strength`)/지원(`/apply`) 3개 페이지
  모두에서 "가 -/+" 버튼이 보이고 작동하는지, 새로고침해도 크기가 유지되는지
  확인
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
