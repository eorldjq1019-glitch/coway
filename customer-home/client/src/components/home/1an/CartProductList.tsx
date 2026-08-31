import React from "react";
import { Trash2, Plus, Sparkles, X } from "lucide-react";
import { Product, summaryRoomLabels } from "../types";

interface CartProductListProps {
  selectedProducts: Product[];
  onRemoveProduct: (id: string) => void;
  onExploreMore?: () => void;
}

export function CartProductList({
  selectedProducts,
  onRemoveProduct,
  onExploreMore,
}: CartProductListProps) {
  if (selectedProducts.length === 0) {
    return (
      <div className="cart-empty-state">
        <div className="cart-empty-icon-wrap">
          <Sparkles size={28} className="cart-empty-sparkle" />
        </div>
        <h4>선택된 가전이 없습니다</h4>
        <p>쇼룸에서 원하는 코웨이 가전의 [ ➕ 담기 ]를 눌러 나만의 맞춤 렌탈 플랜을 구성해 보세요.</p>
        {onExploreMore && (
          <button type="button" className="cart-empty-action-btn" onClick={onExploreMore}>
            쇼룸 가전 둘러보기
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="cart-items-scroll-track">
      <div className="cart-items-count-badge">
        <span>선택한 가전 목록</span>
        <b>총 {selectedProducts.length}대</b>
      </div>

      <div className="cart-items-list">
        {selectedProducts.map((product) => (
          <div key={product.id} className="cart-item-card">
            <div className="cart-item-thumb">
              <img src={product.image} alt={product.name} />
            </div>

            <div className="cart-item-info">
              <div className="cart-item-meta">
                <span className="cart-room-tag">{summaryRoomLabels[product.room] || product.category}</span>
                <span className="cart-cat-tag">{product.category}</span>
              </div>
              <h4 className="cart-item-name">{product.name}</h4>
              <div className="cart-item-price-row">
                <span className="cart-monthly-fee">{product.price}</span>
              </div>
            </div>

            <button
              type="button"
              className="cart-item-remove-btn"
              onClick={() => onRemoveProduct(product.id)}
              aria-label={`${product.name} 삭제`}
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
