import React from "react";
import { getLinkedProduct, PLACEHOLDER_LINK_TEXT } from "../../../../shared/placeholderProductLinks";
import type { DbCatalogProduct } from "../../../../server/db/catalogTypes";

interface Props {
  productId: string;
  onSelectProduct?: (product: DbCatalogProduct) => void;
  products?: DbCatalogProduct[];
}

export function AdminPlaceholderLinkBadge({ productId, onSelectProduct, products }: Props) {
  const linked = getLinkedProduct(productId);
  if (!linked) return null;

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onSelectProduct && products) {
      const target = products.find((p) => p.id === linked.productId);
      if (target) {
        onSelectProduct(target);
        return;
      }
    }
    window.open(`/product/${linked.productId}`, "_blank");
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="admin-placeholder-badge"
      style={{
        fontSize: "10px",
        padding: "1px 6px",
        borderRadius: "4px",
        background: "rgba(59,130,246,0.15)",
        color: "var(--admin-info-text, #1d4ed8)",
        fontWeight: 600,
        border: "none",
        cursor: "pointer",
        display: "inline-flex",
        alignItems: "center",
        lineHeight: "1.4",
      }}
      title={`/product/${linked.productId}`}
    >
      {PLACEHOLDER_LINK_TEXT.adminBadge(linked.name)}
    </button>
  );
}
