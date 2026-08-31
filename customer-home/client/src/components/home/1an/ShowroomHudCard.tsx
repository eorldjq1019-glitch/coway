import React from "react";
import { ChevronUp, ChevronDown, Check, Plus, Shuffle } from "lucide-react";
import { Product } from "../types";
import "./ShowroomHudCard.css";

interface ShowroomHudCardProps {
  products: Product[];
  currentIndex: number;
  onIndexChange: (index: number) => void;
  selectedIds: string[];
  onToggleProduct: (product: Product) => void;
  term?: string;
}

export function ShowroomHudCard({
  products,
  currentIndex,
  onIndexChange,
  selectedIds,
  onToggleProduct,
  term = "5",
}: ShowroomHudCardProps) {
  if (!products.length) return null;

  const safeIdx = Math.max(0, Math.min(products.length - 1, currentIndex));
  const currentProduct = products[safeIdx] ?? products[0];
  if (!currentProduct) return null;

  const isSelected = selectedIds.includes(currentProduct.id);
  const monthlyFee = currentProduct.rentalPlans?.[term]
    ? `${currentProduct.rentalPlans[term].toLocaleString()}원~`
    : currentProduct.price;

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (safeIdx > 0) onIndexChange(safeIdx - 1);
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (safeIdx < products.length - 1) onIndexChange(safeIdx + 1);
  };

  const handleCycle = (e: React.MouseEvent) => {
    e.stopPropagation();
    onIndexChange((safeIdx + 1) % products.length);
  };

  return (
    <div className="showroom-hud-card" onClick={(e) => e.stopPropagation()}>
      <div className="hud-card-top-row">
        <div className="hud-card-info">
          <div className="hud-product-title-row">
            <span className="hud-cat-icon">📱</span>
            <h4>{currentProduct.name}</h4>
          </div>
          <div className="hud-price-row">
            <strong>월 {monthlyFee}</strong>
            <small>(제휴카드 적용 시 추가 할인)</small>
          </div>
        </div>

        <div className="hud-controls-group">
          <button
            type="button"
            className="hud-cycle-badge-btn"
            onClick={handleCycle}
            title="모델 교체"
          >
            <span>{safeIdx + 1}/{products.length} 모델</span>
            <Shuffle size={12} />
          </button>

          <div className="hud-arrow-buttons">
            <button
              type="button"
              className="hud-arrow-btn"
              onClick={handlePrev}
              disabled={safeIdx === 0}
              aria-label="이전 모델 (위)"
            >
              <ChevronUp size={15} />
            </button>
            <button
              type="button"
              className="hud-arrow-btn"
              onClick={handleNext}
              disabled={safeIdx === products.length - 1}
              aria-label="다음 모델 (아래)"
            >
              <ChevronDown size={15} />
            </button>
          </div>
        </div>
      </div>

      <button
        type="button"
        className={`hud-plan-add-btn ${isSelected ? "is-selected" : ""}`}
        onClick={() => onToggleProduct(currentProduct)}
      >
        {isSelected ? (
          <>
            <Check size={13} /> 내 렌탈 플랜에 담김
          </>
        ) : (
          <>
            <Plus size={13} /> 이 제품 플랜에 담기
          </>
        )}
      </button>
    </div>
  );
}
