import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { STORE_SITE_TEXT } from "@/lib/storeSiteAdminTexts";

interface CategoryProductPickerProps {
  productSearch: string;
  onSearchChange: (s: string) => void;
  allProducts: Array<{ id: string; name?: string; model?: string }>;
  includeProductIds: string[];
  excludeProductIds: string[];
  onIncludeAdd: (id: string) => void;
  onIncludeRemove: (id: string) => void;
  onExcludeAdd: (id: string) => void;
  onExcludeRemove: (id: string) => void;
  disabled?: boolean;
}

export function CategoryProductPicker({
  productSearch,
  onSearchChange,
  allProducts,
  includeProductIds,
  excludeProductIds,
  onIncludeAdd,
  onIncludeRemove,
  onExcludeAdd,
  onExcludeRemove,
  disabled = false,
}: CategoryProductPickerProps) {
  const filteredProducts = productSearch.trim()
    ? allProducts
        .filter((p) => (p.name || "").includes(productSearch) || (p.model || "").includes(productSearch))
        .slice(0, 5)
    : [];

  return (
    <div className="flex flex-col gap-2">
      <label className="text-xs font-semibold text-[var(--admin-text-main)]">
        {STORE_SITE_TEXT.selectProductPlaceholder}
      </label>
      <Input
        value={productSearch}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder={STORE_SITE_TEXT.selectProductPlaceholder}
        className="h-8 text-xs"
        disabled={disabled}
      />
      {filteredProducts.length > 0 && (
        <div className="flex flex-col gap-1 p-1 border rounded max-h-32 overflow-y-auto border-[var(--admin-card-border)]">
          {filteredProducts.map((p) => (
            <div key={p.id} className="flex items-center justify-between text-xs p-1">
              <span className="truncate">{p.name || p.model || p.id}</span>
              <div className="flex gap-1 shrink-0">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-6 text-[11px] px-1.5"
                  onClick={() => onIncludeAdd(p.id)}
                  disabled={disabled}
                >
                  + 포함
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-6 text-[11px] px-1.5"
                  onClick={() => onExcludeAdd(p.id)}
                  disabled={disabled}
                >
                  - 제외
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="p-2 border rounded border-[var(--admin-card-border)] flex flex-col gap-1">
          <span className="font-semibold text-[11px] text-[var(--admin-text-muted)]">
            {STORE_SITE_TEXT.includeProducts} ({includeProductIds.length})
          </span>
          <div className="flex flex-wrap gap-1">
            {includeProductIds.map((id) => (
              <span key={id} className="px-1.5 py-0.5 text-[11px] bg-muted rounded flex items-center gap-1">
                {id}
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onIncludeRemove(id)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>
        <div className="p-2 border rounded border-[var(--admin-card-border)] flex flex-col gap-1">
          <span className="font-semibold text-[11px] text-[var(--admin-text-muted)]">
            {STORE_SITE_TEXT.excludeProducts} ({excludeProductIds.length})
          </span>
          <div className="flex flex-wrap gap-1">
            {excludeProductIds.map((id) => (
              <span key={id} className="px-1.5 py-0.5 text-[11px] bg-muted rounded flex items-center gap-1">
                {id}
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onExcludeRemove(id)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
