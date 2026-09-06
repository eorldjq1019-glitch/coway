import React from "react";
import { Trash2, Plus, Sparkles, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { CATEGORY_KEY } from "@/lib/i18n/categoryMapping";
import { Product, summaryRoomLabels } from "../types";
import { resolveProductText } from "@/lib/i18n/resolveProductText";
import { useProductImageFallback } from "@/hooks/useProductImageFallback";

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
  const { t, lang } = useI18n();
  const { onError } = useProductImageFallback();
  if (selectedProducts.length === 0) {
    return (
      <div className="cart-empty-state">
        <div className="cart-empty-icon-wrap">
          <Sparkles size={28} className="cart-empty-sparkle" />
        </div>
        <h4>{t("showroom.cart.emptyTitle")}</h4>
        <p>{t("showroom.cart.emptyDesc")}</p>
        {onExploreMore && (
          <button type="button" className="cart-empty-action-btn" onClick={onExploreMore}>
            {t("showroom.cart.exploreShowroomBtn")}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="cart-items-scroll-track">
      <div className="cart-items-count-badge">
        <span>{t("showroom.cart.selectedListTitle")}</span>
        <b>{t("showroom.cart.totalCount", { count: selectedProducts.length })}</b>
      </div>

      <div className="cart-items-list">
        {selectedProducts.map((product) => {
          const productCategory = t(`product.category.${CATEGORY_KEY[product.category] ?? product.category}`, { defaultValue: product.category });
          const productName = resolveProductText(product, lang, "name");
          return (
            <div key={product.id} className="cart-item-card">
              <div className="cart-item-thumb">
                <img
                  src={product.image}
                  alt={productName}
                  onError={onError(product.category || product.id)}
                />
              </div>

              <div className="cart-item-info">
                <div className="cart-item-meta">
                  <span className="cart-room-tag">{summaryRoomLabels[product.room] || productCategory}</span>
                  <span className="cart-cat-tag">{productCategory}</span>
                </div>
                <h4 className="cart-item-name">{productName}</h4>
                <div className="cart-item-price-row">
                  <span className="cart-monthly-fee">{product.price}</span>
                </div>
              </div>

              <button
                type="button"
                className="cart-item-remove-btn"
                onClick={() => onRemoveProduct(product.id)}
                aria-label={t("a11y.cart.removeItem", { name: productName })}
              >
              <X size={15} />
            </button>
          </div>
        );
      })}
      </div>
    </div>
  );
}
