import React, { useState } from "react";
import { ChevronUp, ChevronDown, Trash2, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { STORE_SITE_TEXT } from "@/lib/storeSiteAdminTexts";

export interface CategoryBestPickerProps {
  parentId?: string | null;
  bestProductIds: string[];
  onChange: (ids: string[]) => void;
  allProducts: Array<{ id: string; name?: string; model?: string }>;
  disabled?: boolean;
}

export function CategoryBestPicker({
  parentId,
  bestProductIds,
  onChange,
  allProducts,
  disabled = false,
}: CategoryBestPickerProps) {
  const [search, setSearch] = useState("");

  if (parentId !== null && parentId !== undefined && parentId !== "") {
    return null;
  }

  const isMax = bestProductIds.length >= 5;

  const filteredProducts = search.trim()
    ? allProducts
        .filter((p) => {
          const s = search.trim().toLowerCase();
          const matchName = (p.name || "").toLowerCase().includes(s);
          const matchModel = (p.model || "").toLowerCase().includes(s);
          const matchId = (p.id || "").toLowerCase().includes(s);
          return matchName || matchModel || matchId;
        })
        .slice(0, 5)
    : [];

  const handleAdd = (id: string) => {
    if (disabled || isMax || bestProductIds.includes(id)) return;
    onChange([...bestProductIds, id]);
  };

  const handleRemove = (id: string) => {
    if (disabled) return;
    onChange(bestProductIds.filter((x) => x !== id));
  };

  const handleMove = (index: number, dir: "up" | "down") => {
    if (disabled) return;
    const target = dir === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= bestProductIds.length) return;
    const next = [...bestProductIds];
    const temp = next[index];
    next[index] = next[target];
    next[target] = temp;
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-3 p-4 rounded-lg border bg-[var(--admin-card-bg)] border-[var(--admin-card-border)]">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-[var(--admin-text-main)]">
            {STORE_SITE_TEXT.categoryBestTitle}
          </span>
          <span className="text-[11px] text-[var(--admin-text-muted)]">
            ({bestProductIds.length}/5)
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={STORE_SITE_TEXT.categoryBestSelectPlaceholder}
          className="h-8 text-xs"
          disabled={disabled}
        />
        {filteredProducts.length > 0 && (
          <div className="flex flex-col gap-1 p-1 border rounded max-h-36 overflow-y-auto border-[var(--admin-card-border)]">
            {filteredProducts.map((p) => {
              const alreadyAdded = bestProductIds.includes(p.id);
              return (
                <div key={p.id} className="flex items-center justify-between text-xs p-1">
                  <span className="truncate text-[var(--admin-text-main)]">
                    {p.name || p.model || p.id}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs px-2 shrink-0"
                    onClick={() => handleAdd(p.id)}
                    disabled={disabled || isMax || alreadyAdded}
                  >
                    {STORE_SITE_TEXT.categoryBestAdd}
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {bestProductIds.length === 0 ? (
        <div className="p-3 text-xs rounded border border-[var(--admin-card-border)] bg-[var(--admin-bg)] text-[var(--admin-text-muted)] flex items-center gap-2">
          <Info className="w-4 h-4 shrink-0" />
          <span>{STORE_SITE_TEXT.categoryBestEmptyNotice}</span>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          {bestProductIds.map((id, idx) => {
            const product = allProducts.find((p) => p.id === id);
            return (
              <div
                key={id}
                className="flex items-center justify-between p-2 rounded border border-[var(--admin-card-border)] bg-[var(--admin-card-bg)] text-xs"
              >
                <div className="flex items-center gap-2 truncate">
                  <span className="w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-semibold bg-[var(--admin-bg)] text-[var(--admin-text-muted)] shrink-0">
                    {idx + 1}
                  </span>
                  <span className="truncate text-[var(--admin-text-main)]">
                    {product?.name || product?.model || id}
                  </span>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    title={STORE_SITE_TEXT.categoryBestMoveUp}
                    aria-label={STORE_SITE_TEXT.categoryBestMoveUp}
                    disabled={disabled || idx === 0}
                    onClick={() => handleMove(idx, "up")}
                    style={{ minWidth: 44, minHeight: 44 }}
                    className="flex items-center justify-center rounded text-[var(--admin-text-muted)] hover:bg-[var(--admin-bg)] disabled:opacity-30"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    title={STORE_SITE_TEXT.categoryBestMoveDown}
                    aria-label={STORE_SITE_TEXT.categoryBestMoveDown}
                    disabled={disabled || idx === bestProductIds.length - 1}
                    onClick={() => handleMove(idx, "down")}
                    style={{ minWidth: 44, minHeight: 44 }}
                    className="flex items-center justify-center rounded text-[var(--admin-text-muted)] hover:bg-[var(--admin-bg)] disabled:opacity-30"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    title={STORE_SITE_TEXT.categoryBestRemove}
                    aria-label={STORE_SITE_TEXT.categoryBestRemove}
                    disabled={disabled}
                    onClick={() => handleRemove(id)}
                    style={{ minWidth: 44, minHeight: 44 }}
                    className="flex items-center justify-center rounded text-[var(--admin-text-muted)] hover:bg-[var(--admin-bg)] disabled:opacity-30"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
