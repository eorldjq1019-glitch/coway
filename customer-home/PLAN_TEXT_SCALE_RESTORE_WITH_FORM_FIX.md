# 글자크기(돋보기) 기능 복원 — 상담 폼(`.consult-form`)만 zoom에서 제외해서 안전하게

## 배경
사용자가 글자크기 기능을 완전히 없애는 데 동의하지 않음(작은 글씨가 안
보이는 사용자를 위한 접근성 기능이라 반드시 있어야 함). 직전 커밋
(`cbba910`, "remove text scaling feature completely")으로 기능 전체가
삭제됐는데, 이를 되돌리고 **문제가 된 부분만 정확히 스코프에서 제외**하는
방식으로 다시 구현한다.

**근본 원인 재확인**: `ConsultDialog`의 상담 신청 폼(`.consult-form`, `<form>`
요소, `display: grid`로 라벨/입력을 세로 배치)이 `.consult-dialog`의
직계 자식이라 예전 규칙 `.consult-dialog > *, .panel-content-interactive {
zoom: var(--dialog-text-scale, 1); }`에 의해 zoom 대상이 됐다. `zoom`이
grid 컨테이너 자신에게 걸리면(특히 확대 배율이 1보다 클 때) 그 안의
`width: 100%` 입력 필드들의 레이아웃 계산이 어긋나는 것으로 보인다(이미
`.home-tour`에 `zoom`을 걸었을 때 `position: fixed` 자식의 기준점이
깨졌던 것과 같은 계열의 zoom 부작용). 이번엔 `.home-tour`를 통째로
제외했던 것과 같은 방식으로, **`.consult-form`만** zoom에서 제외해서
문제를 원천 차단하고 나머지 다이얼로그 텍스트(제목, 설명, 안내 카드 등)와
`ProductDetailPanel` 콘텐츠는 계속 확대/축소되게 유지한다.

## 작업

### 1. `client/src/hooks/useTextScale.ts` 복원 (직전 삭제된 것과 동일)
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
    try {
      window.localStorage.setItem(STORAGE_KEY, String(scale));
    } catch {
      /* ignore */
    }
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

  return {
    scale,
    increase,
    decrease,
    canIncrease: scale !== STEPS[STEPS.length - 1],
    canDecrease: scale !== STEPS[0],
  };
}
```

### 2. `client/src/components/home/TextSizeControl.tsx` 복원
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

### 3. `client/src/index.css` 수정
`.minimap-trigger` 규칙 근처에 복원:
```css
.text-size-control { display: flex; align-items: center; gap: 2px; height: 30px; padding: 0 6px; border: 1px solid rgba(255,255,255,.28); border-radius: 15px; background: rgba(28,27,21,.16); color: #fff; backdrop-filter: blur(10px); }
.text-size-control span { font-size: 10px; font-weight: 700; opacity: .7; }
.text-size-control button { display: grid; place-items: center; width: 18px; height: 18px; border: 0; background: transparent; color: #fff; }
.text-size-control button:disabled { opacity: .3; cursor: default; }
.text-size-control button:not(:disabled):hover { opacity: .8; }
```

`.rental-planner` 규칙 다음 줄 근처에 zoom 규칙을 **이번엔 `.consult-form`을
명시적으로 제외**해서 복원:
```css
.consult-dialog > *, .panel-content-interactive { zoom: var(--dialog-text-scale, 1); }
.consult-form { zoom: 1; }
```
(`.consult-form`은 `.consult-dialog`의 직계 자식이라 첫 번째 규칙에도
매치되지만, 더 구체적인 두 번째 규칙 `.consult-form { zoom: 1; }`이 뒤에
와서 이 요소에 한해 zoom을 다시 100%로 고정시킨다 — CSS 클래스 선택자끼리
동일 특이도라 소스 순서상 나중에 오는 규칙이 이긴다. 폼 안의 라벨/입력
텍스트 자체는 확대 안 되지만, 레이아웃이 깨지는 것보다는 안전한 절충.)

### 4. `client/src/pages/Home.tsx` 수정
`import { TextSizeControl } from "@/components/home/TextSizeControl";` 추가.
`.header-actions` 안, `<HomeMinimap ... />` 다음·`<button
className="help-button">` 이전에 `<TextSizeControl />` 추가(직전 삭제
이전과 동일한 위치).

## 검증 (매우 중요 — 반드시 다 확인)
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 로컬 dev 서버에서 "가 +"를 최대(1.3배)까지 눌러 글자를 최대로 키운 뒤:
  1. 상담 신청 다이얼로그(ConsultDialog)를 열어서 "이름"/"연락처"/"추천인
     코드" 입력 필드가 라벨 아래 정상적으로 한 줄씩 세로 배치되는지(레이아웃
     안 깨지는지) — **이번 수정의 핵심 확인 사항**
  2. "플랜 검토"(PlanSummaryDialog) 등 다른 다이얼로그 텍스트는 여전히
     커지는지
  3. `ProductDetailPanel` 콘텐츠도 여전히 커지는지
  4. 씬 마커/미니맵 좌표는 여전히 정상인지(회귀 확인)
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
