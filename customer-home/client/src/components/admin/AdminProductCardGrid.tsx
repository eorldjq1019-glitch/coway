import React from "react";
import { Edit2, Trash2, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StoreProductCard } from "../../store/StoreProductCard";
import { AdminPlaceholderLinkBadge } from "./AdminPlaceholderLinkBadge";
import type { DbCatalogProduct } from "../../../../server/db/catalogTypes";
import type { GlobalPricingRules } from "@shared/pricing";
import "./AdminProductCardGrid.css";

interface Props {
  products: DbCatalogProduct[];
  allProducts?: DbCatalogProduct[];
  selectedProductId?: string | null;
  onSelectProduct: (product: DbCatalogProduct) => void;
  onDeleteProduct?: (productId: string, name: string) => void;
  isDeleting?: boolean;
  brokenImageIds?: Set<string>;
  rules?: GlobalPricingRules | null;
}

export function AdminProductCardGrid({
  products,
  allProducts,
  selectedProductId,
  onSelectProduct,
  onDeleteProduct,
  isDeleting,
  brokenImageIds,
  rules,
}: Props) {
  if (products.length === 0) {
    return (
      <div className="admin-card-grid-empty" role="status">
        <p>이 분류에 등록된 제품이 없습니다.</p>
      </div>
    );
  }

  const handleCardClickCapture = (e: React.MouseEvent, product: DbCatalogProduct) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    onSelectProduct(product);
  };

  return (
    <div className="admin-product-card-grid-wrapper">
      <div className="admin-product-card-grid">
        {products.map((product) => {
          const dims = (product as any).dimensions;
          const hasDims = Boolean(dims?.widthMm && dims?.heightMm && dims?.depthMm);
          const isBroken = brokenImageIds?.has(product.id);
          const isHidden = !product.visible;
          const isSelected = selectedProductId === product.id;

          return (
            <div
              key={product.id}
              className={`admin-product-card-item ${isHidden ? "is-hidden-product" : ""} ${isSelected ? "is-selected-card" : ""}`}
              data-testid="admin-product-card"
              data-product-id={product.id}
              data-product-name={product.name}
            >
              <div
                className="admin-product-card-container"
                onClickCapture={(e) => handleCardClickCapture(e, product)}
              >
                {isHidden && (
                  <div className="admin-card-overlay-header">
                    <span className="admin-card-badge-hidden">
                      <EyeOff size={11} /> 숨김
                    </span>
                  </div>
                )}

                <StoreProductCard product={product} rules={rules} />
              </div>

              <div className="admin-card-meta-line">
                <span className="product-id-tag" data-user-content="true">
                  {product.id}
                </span>
                {isBroken && <span className="image-broken-tag">이미지 깨짐</span>}
                <span className={`dim-tag ${hasDims ? "dim-ok" : "dim-missing"}`}>
                  {hasDims ? `${dims.widthMm}×${dims.depthMm}×${dims.heightMm}` : "치수 누락"}
                </span>
                <AdminPlaceholderLinkBadge
                  productId={product.id}
                  onSelectProduct={onSelectProduct}
                  products={allProducts ?? products}
                />
                <div className="admin-card-actions">
                  <Button
                    size="sm"
                    variant="outline"
                    className="admin-card-action-btn"
                    data-testid="admin-product-edit-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectProduct(product);
                    }}
                  >
                    <Edit2 size={12} /> 수정
                  </Button>
                  {onDeleteProduct && (
                    <Button
                      size="sm"
                      variant="destructive"
                      className="admin-card-action-btn"
                      data-testid="admin-product-delete-btn"
                      disabled={isDeleting}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteProduct(product.id, product.name);
                      }}
                    >
                      <Trash2 size={12} /> 삭제
                    </Button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
