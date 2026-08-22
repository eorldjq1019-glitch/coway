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
