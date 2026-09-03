# PlannerBar(하단 플랜바) 원본 구조로 전면 복원

## 배경
`ProductDetailPanel.tsx`와 똑같은 패턴 — `client/src/components/home/PlannerBar.tsx`가
원본과 완전히 다른 구조로 재작성되어 있다. 현재 클래스명(`planner-controls`,
`control-group`, `planner-actions`, `planner-share`, `planner-reset`,
`planner-submit`)은 기존 CSS 어디에도 정의돼 있지 않아서 사실상 거의
언스타일(unstyled) 상태로 렌더링되고 있었다 — 스크린샷에서 텍스트/아이콘이
겹쳐 보이는 것도 이 때문. 원본은 `.rental-planner`, `.planner-status`,
`.planner-dot`, `.planner-summary`, `.planner-product-mini`, `.planner-notice`,
`.planner-action`(단일 버튼) 클래스를 쓰며, 이 CSS는 `client/src/index.css`,
`client/src/pages/HomeUx.css`에 이미 다 존재한다(확인됨).

**원본 그대로 이식할 것 — 새로 디자인하지 말 것.**

## 작업

### 1. `client/src/components/home/PlannerBar.tsx` 전면 교체
아래 원본 구조로 바꿀 것. Props는 최대한 기존 것 재사용하되, 원본이 요구하는
추가 정보(`planPersistenceActive`, 선택 제품 목록의 카테고리 미리보기용
`selectedProducts`)가 없으면 아래처럼 최소 대체할 것:
- `planPersistenceActive` prop이 없으면 상태 텍스트는 그냥 "내 렌탈 플랜"
  타이틀만 두고 "자동 저장"/"플랜 준비" 전환 문구는 생략 가능(과설계 금지,
  이 정보가 없으면 무리해서 새 prop 만들지 말고 "자동 저장"으로 고정해도 됨).
- `selectedProducts`(카테고리 배열, `planner-product-mini`용)가 필요하면 이미
  `Home.tsx`에 `plan.selectedProducts`가 있으니 새 prop `selectedProducts:
  { id: string; category: string }[]`로 추가해서 넘길 것.

```tsx
import React from "react";
import { ArrowRight, Check } from "lucide-react";

interface PlannerBarProps {
  selectedProductCount: number;
  selectedProducts: { id: string; category: string }[];
  formattedTotalMonthlyFee: string;
  onOpenSummary: () => void;
  planNotice: string | null;
}

export function PlannerBar({
  selectedProductCount,
  selectedProducts,
  formattedTotalMonthlyFee,
  onOpenSummary,
  planNotice,
}: PlannerBarProps) {
  return (
    <footer className={`rental-planner ${selectedProductCount ? "has-product" : ""}`}>
      <div className="planner-status">
        <span className="planner-dot" />
        <span><small>자동 저장</small><b>내 렌탈 플랜</b></span>
      </div>
      <div className="planner-summary" aria-label={`선택한 제품 ${selectedProductCount}개`}>
        {selectedProductCount ? (
          <><small>선택 제품 {String(selectedProductCount).padStart(2, "0")}개</small><b>월 {formattedTotalMonthlyFee}원~</b></>
        ) : (
          <><small>제품을 선택해 보세요</small><b>나에게 맞는 렌탈 플랜</b></>
        )}
      </div>
      {selectedProducts.length > 0 && (
        <div className="planner-product-mini">
          {selectedProducts.slice(0, 2).map((product) => <span key={product.id}>{product.category}</span>)}
          {selectedProducts.length > 2 && <span>+{selectedProducts.length - 2}</span>}
        </div>
      )}
      {planNotice && <p className="planner-notice" role="status"><Check size={12} /> {planNotice}</p>}
      <button className="planner-action" disabled={!selectedProductCount} onClick={onOpenSummary}>
        {selectedProductCount ? "플랜 검토" : "제품 둘러보기"}
        <ArrowRight size={16} />
      </button>
    </footer>
  );
}
```

**주의**: 원본엔 약정(term)/희망예산(budget) 선택 UI가 이 하단바에 없다 —
그건 이미 `ProductDetailPanel.tsx`(패널)의 "01 이용 기간"/"02 월 희망 가격대"
섹션에서 처리한다(방금 복원 완료). 하단바에 중복으로 넣지 말 것.

**확인 완료 — 공유 버튼(`Share2`)/초기화 버튼(`RotateCcw`)은 안전하게 삭제할
것**: 공유는 이미 `PlanSummaryDialog.tsx`의 `plan-share-launch` 버튼에서,
초기화는 같은 파일의 `summary-reset` 버튼에서 원본과 동일하게 이미 처리되고
있음(둘 다 확인됨, 기능 중복이라 하단바에서 빼도 손실 없음). `onOpenShare`,
`onClearPlan` props와 관련 버튼 JSX는 PlannerBar에서 완전히 제거할 것.

### 2. `client/src/pages/Home.tsx`의 `<PlannerBar ... />` 호출부 수정
새 prop 시그니처에 맞게 전달값 조정(`selectedProducts={plan.selectedProducts}` 등,
term/budget/onTermChange/onBudgetChange/onOpenShare/onClearPlan 관련 prop은
위 1번에서 최종 결정한 대로 유지하거나 제거).

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
