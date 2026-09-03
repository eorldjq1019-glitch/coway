# "지난 렌탈 플랜 이어보기" 이후 자동저장이 다시 켜지지 않는 버그 수정

## 배경 (근본 원인)
`client/src/hooks/useHomePlan.ts`의 `planPersistenceActive` state(11번째 줄)는
"선택 내용이 바뀔 때마다 `localStorage`에 자동 저장할지"를 게이팅하는
플래그다. 26번째 줄의 저장용 `useEffect`(`if (!planPersistenceActive) return;`)가
이 플래그가 `true`일 때만 `selectedIds`/`term`/`budget`을 `rental-home-plan`
키로 저장한다.

문제: 14~23번째 줄의 초기 로드 `useEffect`를 보면—
- 저장된 플랜이 **없거나 무효**할 때만(18번째 줄 `if (!rawPlan) { ...
  setPlanPersistenceActive(true); return; }`, 21번째 줄
  `else { ...; setPlanPersistenceActive(true); }`) `planPersistenceActive`가
  `true`로 켜진다.
- 저장된 플랜이 **있고 유효**할 때(20번째 줄
  `if (parsedPlan) { setSavedPlan(parsedPlan); setResumePlanOpen(true); }`)는
  `planPersistenceActive`를 켜는 코드가 **없다.** 즉 "지난 렌탈 플랜을
  이어볼까요?" 다이얼로그가 뜨는 바로 그 상황에서만 `planPersistenceActive`가
  계속 `false`로 남는다.

이 상태에서 `client/src/components/home/HomeDialogHub.tsx` 123~131번째 줄의
`onResumeSavedPlan`(플랜 이어보기)과 `onDiscardSavedPlan`(새 플랜 시작하기)
핸들러 어디에서도 `planPersistenceActive`를 켜주지 않는다(애초에
`useHomePlan.ts`가 `setPlanPersistenceActive`를 반환 객체에 포함하지도 않아서
—53~74번째 줄 return 목록 확인— 훅 바깥에서 켤 방법 자체가 없다).

결과: 사용자가 "이 플랜 이어보기"를 눌러서 `selectedIds`/`term`/`budget`을
복원해도(React state는 정상적으로 바뀜), 그 이후 사용자가 제품을 추가/제거하거나
페이지를 새로고침하면 `planPersistenceActive`가 계속 `false`라 아무 것도
`localStorage`에 저장되지 않는다 — 즉 그 세션에서 자동저장 기능이 영구적으로
꺼진 채로 남는다. 사용자가 "이어보기가 작동 안 한다"고 느끼는 것과 일치하는
실제 결함.

## 작업 (`client/src/hooks/useHomePlan.ts`)

### 1. 반환 객체에 `setPlanPersistenceActive` 추가
53~74번째 줄 `return { ... }` 안에 `setPlanPersistenceActive,`를 추가할 것
(다른 setter들과 같은 위치에, 예: `setSavedPlan,` 다음 줄).

### 2. 로드 시점에 무조건 활성화하도록 정리
14~23번째 줄의 초기 로드 `useEffect`를 아래처럼 바꿔서, 저장된 플랜이 있어서
다이얼로그를 띄우는 경우에도 `planPersistenceActive`가 켜지도록 할 것(다이얼로그가
떠 있는 동안에도 자동저장 자체는 계속 켜져 있어야 향후 어떤 경로로 상태가
바뀌든 안전하다 — 이어보기/새플랜시작 둘 다 이미 `selectedIds` 등을 통해서만
저장 내용이 바뀌므로 다이얼로그가 열려 있는 짧은 순간에 자동저장이 켜져
있어도 부작용 없음):
```ts
useEffect(() => {
  if (sharedToken) { setPlanPersistenceActive(true); return; }
  try {
    const rawPlan = window.localStorage.getItem("rental-home-plan");
    if (!rawPlan) { setPlanPersistenceActive(true); return; }
    const parsedPlan = parseStoredRentalPlan(rawPlan, products.map((p) => p.id), terms, budgets);
    if (parsedPlan) { setSavedPlan(parsedPlan); setResumePlanOpen(true); }
    else { window.localStorage.removeItem("rental-home-plan"); }
    setPlanPersistenceActive(true);
  } catch { window.localStorage.removeItem("rental-home-plan"); setPlanPersistenceActive(true); }
}, [sharedToken, products.length]);
```
(핵심 변경: `if (parsedPlan) {...}` 분기 안에서 `return`하지 않고, 그 아래로
흘러서 마지막에 `setPlanPersistenceActive(true)`가 항상 호출되게 정리 — 기존의
"무효한 플랜이면 else 분기에서 켠다" 로직과 합쳐서 마지막 줄 하나로 통일한 것.
`try` 블록 마지막에 `setPlanPersistenceActive(true);`를 두어 정상/무효 두
경로 모두 커버.)

### 3. 참고 — 다른 파일은 손대지 말 것
`client/src/components/home/HomeDialogHub.tsx`의 `onResumeSavedPlan`/
`onDiscardSavedPlan`은 수정 불필요 — 위 훅 수정만으로 `planPersistenceActive`가
로드 시점에 항상 `true`가 되므로 이어보기/새플랜시작 이후 자동저장이 정상
작동한다.

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 로컬 dev 서버에서: (1) 제품을 담아 플랜을 만든 뒤 새로고침 → "지난 렌탈
  플랜을 이어볼까요?" 다이얼로그에서 "이 플랜 이어보기" 클릭 → 플랜이
  복원되는지, (2) 복원 후 제품을 하나 더 담거나 빼본 뒤 다시 새로고침 →
  방금 바뀐 내용까지 반영된 채로 유지되는지(= 자동저장이 계속 켜져 있는지)
  확인
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
