import React, { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { HOME_EDITOR_TEXT } from "./homeEditorTexts";
import { ChevronUp, ChevronDown, Trash2, Plus, AlertCircle, Search } from "lucide-react";

export interface RecommendSettingsProps {
  productIds: string[];
  onChange: (productIds: string[]) => void;
}

export function RecommendSettings({ productIds, onChange }: RecommendSettingsProps) {
  const [search, setSearch] = useState("");
  const productsQuery = trpc.products.adminList.useQuery(undefined, { staleTime: 60_000, retry: false });
  const allProducts = productsQuery.data ?? [];

  const productsMap = useMemo(() => {
    const map = new Map<string, any>();
    for (const p of allProducts) {
      if (p?.id) map.set(p.id, p);
    }
    return map;
  }, [allProducts]);

  const candidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allProducts.filter((p) => {
      if (!p || !p.id) return false;
      if (!q) return true;
      return (p.name || "").toLowerCase().includes(q) || (p.category || "").toLowerCase().includes(q);
    });
  }, [allProducts, search]);

  const handleAdd = (id: string) => {
    if (productIds.length >= 8 || productIds.includes(id)) return;
    onChange([...productIds, id]);
  };

  const handleRemove = (index: number) => {
    onChange(productIds.filter((_, i) => i !== index));
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= productIds.length) return;
    const next = [...productIds];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChange(next);
  };

  return (
    <div className="home-editor-drawer-content" data-testid="recommend-settings">
      <div className="mb-4">
        <h2 className="text-base font-bold text-[var(--admin-text-main)]">{HOME_EDITOR_TEXT.recommendSettingsTitle}</h2>
        <p className="text-xs text-[var(--admin-text-muted)] mt-1">{HOME_EDITOR_TEXT.recommendSettingsDesc}</p>
      </div>

      {productIds.length === 0 && (
        <div className="home-editor-warning-box mb-4" data-testid="recommend-empty-notice">
          <AlertCircle className="w-4 h-4 shrink-0 text-[var(--admin-warning)]" />
          <span>{HOME_EDITOR_TEXT.recommendEmptyNotice}</span>
        </div>
      )}

      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-[var(--admin-text-main)]">
            {HOME_EDITOR_TEXT.recommendSelectedTitle} ({productIds.length}/8)
          </span>
          {productIds.length >= 8 && (
            <span className="text-xs text-[var(--admin-warning)]" data-testid="recommend-max-notice">
              {HOME_EDITOR_TEXT.recommendMaxNotice}
            </span>
          )}
        </div>

        <div className="flex flex-col gap-2">
          {productIds.map((id, idx) => {
            const prod = productsMap.get(id);
            const name = prod?.name || id;
            return (
              <div key={`${id}-${idx}`} className="home-editor-recommend-item" data-testid={`selected-item-${id}`}>
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span className="text-xs font-bold text-[var(--admin-text-muted)] w-4 shrink-0">{idx + 1}</span>
                  <span className="text-xs font-medium text-[var(--admin-text-main)] truncate">{name}</span>
                  {prod && !prod.visible && (
                    <span className="home-editor-badge text-[11px]">{HOME_EDITOR_TEXT.recommendBadgeHidden}</span>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={HOME_EDITOR_TEXT.moveUp}
                    disabled={idx === 0}
                    onClick={() => handleMove(idx, -1)}
                    className="home-editor-btn !min-h-[44px] !min-w-[44px] !p-2 disabled:opacity-30 disabled:cursor-not-allowed"
                    data-testid={`btn-up-${id}`}
                  >
                    <ChevronUp className="w-4 h-4 text-[var(--admin-text-main)]" />
                  </button>
                  <button
                    type="button"
                    aria-label={HOME_EDITOR_TEXT.moveDown}
                    disabled={idx === productIds.length - 1}
                    onClick={() => handleMove(idx, 1)}
                    className="home-editor-btn !min-h-[44px] !min-w-[44px] !p-2 disabled:opacity-30 disabled:cursor-not-allowed"
                    data-testid={`btn-down-${id}`}
                  >
                    <ChevronDown className="w-4 h-4 text-[var(--admin-text-main)]" />
                  </button>
                  <button
                    type="button"
                    aria-label={HOME_EDITOR_TEXT.recommendRemoveBtn}
                    onClick={() => handleRemove(idx)}
                    className="home-editor-btn !min-h-[44px] !min-w-[44px] !p-2"
                    data-testid={`btn-remove-${id}`}
                  >
                    <Trash2 className="w-4 h-4 text-[var(--admin-danger-text)]" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mb-4">
        <span className="text-xs font-semibold text-[var(--admin-text-main)] block mb-2">
          {HOME_EDITOR_TEXT.recommendCandidatesTitle}
        </span>
        <div className="relative mb-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={HOME_EDITOR_TEXT.recommendSearchPlaceholder}
            aria-label={HOME_EDITOR_TEXT.recommendSearchLabel}
            className="home-editor-input pl-8"
            data-testid="recommend-search-input"
          />
          <Search className="w-4 h-4 text-[var(--admin-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        {productsQuery.isLoading ? (
          <p className="text-xs text-[var(--admin-text-muted)]">{HOME_EDITOR_TEXT.recommendLoading}</p>
        ) : candidates.length === 0 ? (
          <p className="text-xs text-[var(--admin-text-muted)]">{HOME_EDITOR_TEXT.recommendNoCandidates}</p>
        ) : (
          <div className="flex flex-col gap-2 max-h-[320px] overflow-y-auto">
            {candidates.map((prod) => {
              const isSelected = productIds.includes(prod.id);
              const isHidden = !prod.visible;
              const isMax = productIds.length >= 8;
              const isAddDisabled = isSelected || isHidden || isMax;

              return (
                <div key={prod.id} className="home-editor-recommend-item" data-testid={`candidate-item-${prod.id}`}>
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="text-xs font-medium text-[var(--admin-text-main)] truncate">{prod.name}</span>
                    {isHidden && (
                      <span className="home-editor-badge text-[11px]" data-testid={`badge-hidden-${prod.id}`}>
                        {HOME_EDITOR_TEXT.recommendBadgeHidden}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label={HOME_EDITOR_TEXT.recommendAddBtn}
                    disabled={isAddDisabled}
                    onClick={() => handleAdd(prod.id)}
                    className="home-editor-btn !min-h-[44px] !min-w-[44px] !p-2 text-xs disabled:opacity-30 disabled:cursor-not-allowed shrink-0"
                    data-testid={`btn-add-${prod.id}`}
                  >
                    <Plus className="w-4 h-4 text-[var(--admin-text-main)]" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default RecommendSettings;
