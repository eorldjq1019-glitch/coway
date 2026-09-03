# 제품 상세 패널에서 "월 희망 가격대" 선택 시 그 가격대 모델만 보여주기

## 배경
`ProductDetailPanel.tsx`의 "같은 카테고리 모델 비교" 그리드
(`model-compare-grid`, `sortedComparableProducts`)가 지금은 추천/베스트
뱃지 필터와 정렬만 지원한다. 사용자가 원하는 것: 같은 패널 안 "02. 월
희망 가격대" 옵션 버튼(`budgets` — "1만원대"/"2만원대"/"3만원대"/
"4만원대+", 이미 있는 `onBudgetChange` 핸들러)을 클릭하면, 그 가격대에
해당하는 렌탈료를 가진 같은 카테고리 모델들만 비교 그리드에 남도록 만든다
(예: 정수기 상세를 열고 "1만원대"를 누르면 1만원대 정수기 모델만 그리드에
보임).

이 "월 희망 가격대" 버튼은 이미 고객의 전체 플랜 예산 선호도
(`plan.budget`)를 바꾸는 용도로도 쓰이고 있으므로, 그 값을 그대로
재사용해서 모델 비교 그리드 필터링에도 쓴다(새 state 만들지 않음).

## 작업

### 1. `client/src/components/home/types.ts`에 가격대 범위 정의 추가
`budgets` 배열(121번째 줄) 다음에 추가:
```ts
export const budgetRanges: Record<string, [number, number]> = {
  "1만원대": [10000, 19999],
  "2만원대": [20000, 29999],
  "3만원대": [30000, 39999],
  "4만원대+": [40000, Number.POSITIVE_INFINITY],
};
```

### 2. `client/src/pages/Home.tsx`의 `sortedComparableProducts` 계산 수정
현재(183~192번째 줄 근처):
```ts
const sortedComparableProducts = useMemo(() => {
  const powerValue = (p: Product) => p.powerValue ?? (Number.parseFloat(p.powerConsumption?.replace(/,/g, ".") ?? "") || Number.POSITIVE_INFINITY);
  return comparableProducts.filter((p) => badgeFilter === "all" || p.badge === badgeFilter).sort((a, b) => {
    ...
  });
}, [comparableProducts, compareSort, plan.term, badgeFilter]);
```
아래처럼 예산 필터링을 추가하되, **필터링 결과가 0개면 전체를 그대로
보여주는 폴백**을 넣을 것(가격대에 맞는 모델이 하나도 없다고 그리드가
텅 비어버리면 UX상 당황스러우므로):
```ts
const budgetFilteredComparableProducts = useMemo(() => {
  const [min, max] = budgetRanges[plan.budget] ?? [0, Number.POSITIVE_INFINITY];
  const filtered = comparableProducts.filter((p) => {
    const fee = getRentalFee(p, plan.term);
    return fee >= min && fee <= max;
  });
  return filtered.length > 0 ? filtered : comparableProducts;
}, [comparableProducts, plan.budget, plan.term]);

const sortedComparableProducts = useMemo(() => {
  const powerValue = (p: Product) => p.powerValue ?? (Number.parseFloat(p.powerConsumption?.replace(/,/g, ".") ?? "") || Number.POSITIVE_INFINITY);
  return budgetFilteredComparableProducts.filter((p) => badgeFilter === "all" || p.badge === badgeFilter).sort((a, b) => {
    if (compareSort === "price-asc") return (a.rentalPlans?.[plan.term] ?? a.monthlyFee) - (b.rentalPlans?.[plan.term] ?? b.monthlyFee);
    if (compareSort === "price-desc") return (b.rentalPlans?.[plan.term] ?? b.monthlyFee) - (a.rentalPlans?.[plan.term] ?? a.monthlyFee);
    if (compareSort === "power-asc") return powerValue(a) - powerValue(b);
    if (compareSort === "power-desc") return powerValue(b) - powerValue(a);
    return 0;
  });
}, [budgetFilteredComparableProducts, compareSort, plan.term, badgeFilter]);
```
(`getRentalFee`는 이미 `./components/home/types`에서 import돼 있는지 확인—
없으면 import 목록에 추가. `budgetRanges`도 같은 곳에서 import.)

### 3. `client/src/components/home/ProductDetailPanel.tsx`에 안내 문구 추가
"같은 카테고리 모델 비교" 섹션 헤딩(`model-compare-heading`) 근처에, 현재
표시 중인 목록이 예산 필터가 적용된 결과인지 구분할 수 있는 작은 안내를
추가할 것. `sortedComparableProducts`가 `products` prop으로 이미
필터링되어 넘어오므로, 이 컴포넌트에서 직접 예산 매치 여부를 다시 계산할
필요는 없음 — 대신 헤딩 옆에 현재 `budget` 값을 보여주는 작은 텍스트만
추가:
```tsx
<div className="model-compare-heading"><span>같은 카테고리 모델 비교</span><small>{sortedComparableProducts.length}개 모델 · {budget} 기준</small></div>
```
(기존 `<small>{sortedComparableProducts.length}개 모델</small>`을 위처럼
`· {budget} 기준`을 덧붙이는 것으로 교체 — `budget`은 이미 이 컴포넌트가
prop으로 받고 있음, 116번째 줄 근처 `model-compare-heading` 부분을 찾아서
수정.)

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 로컬 dev 서버에서: (1) 정수기 같은, 같은 카테고리 모델이 여러 개인 제품을
  열어서 "월 희망 가격대"를 바꿔가며 클릭했을 때 모델 비교 그리드가
  그 가격대에 맞는 모델로 좁혀지는지, (2) 맞는 모델이 하나도 없는 가격대를
  선택했을 때 그리드가 텅 비지 않고 전체 모델이 그대로 보이는지, (3) 헤딩
  옆에 "N개 모델 · OO만원대 기준" 문구가 뜨는지
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
