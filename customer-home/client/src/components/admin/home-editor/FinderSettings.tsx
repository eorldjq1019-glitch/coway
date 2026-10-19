import React, { useState, useMemo } from "react";
import type { ProductFinderMap } from "@shared/homeLayout";
import { ALL_NEEDS, ALL_SPACES } from "@/store/sections/productFinderLogic";
import { trpc } from "@/lib/trpc";
import { HOME_EDITOR_TEXT } from "./homeEditorTexts";
import { AlertCircle } from "lucide-react";

export interface FinderSettingsProps {
  finder: ProductFinderMap;
  onChange: (finder: ProductFinderMap) => void;
}

export function FinderSettings({ finder, onChange }: FinderSettingsProps) {
  const [activeTab, setActiveTab] = useState<"needs" | "spaces">("needs");

  const productsQuery = trpc.products.adminList.useQuery(undefined, { staleTime: 60_000, retry: false });

  const categories = useMemo(() => {
    const set = new Set<string>();
    (productsQuery.data ?? []).forEach((p) => p?.category?.trim() && set.add(p.category.trim()));
    return Array.from(set).sort((a, b) => a.localeCompare(b, "ko"));
  }, [productsQuery.data]);

  const currentItems = activeTab === "needs" ? ALL_NEEDS : ALL_SPACES;

  const handleToggleCategory = (groupKey: string, cat: string) => {
    const isNeeds = activeTab === "needs";
    const currentList = isNeeds ? finder.needs[groupKey] ?? [] : finder.spaces[groupKey] ?? [];
    const exists = currentList.includes(cat);
    if (!exists && currentList.length >= 20) return;
    const nextList = exists ? currentList.filter((c) => c !== cat) : [...currentList, cat];

    if (isNeeds) {
      onChange({ needs: { ...finder.needs, [groupKey]: nextList }, spaces: finder.spaces });
    } else {
      onChange({ needs: finder.needs, spaces: { ...finder.spaces, [groupKey]: nextList } });
    }
  };

  return (
    <div className="home-editor-drawer-content">
      <div className="mb-4">
        <h2 className="text-base font-bold text-[var(--admin-text-main)]">{HOME_EDITOR_TEXT.finderSettingsTitle}</h2>
        <p className="text-xs text-[var(--admin-text-muted)] mt-1">{HOME_EDITOR_TEXT.finderSettingsDesc}</p>
      </div>

      <div className="flex gap-2 mb-4 border-b border-[var(--admin-card-border)] pb-2">
        <button type="button" onClick={() => setActiveTab("needs")} data-testid="tab-needs"
          className={`home-editor-btn !min-h-[36px] text-xs px-3 font-semibold ${activeTab === "needs" ? "home-editor-chip-selected" : ""}`}>
          {HOME_EDITOR_TEXT.finderNeedsTab}
        </button>
        <button type="button" onClick={() => setActiveTab("spaces")} data-testid="tab-spaces"
          className={`home-editor-btn !min-h-[36px] text-xs px-3 font-semibold ${activeTab === "spaces" ? "home-editor-chip-selected" : ""}`}>
          {HOME_EDITOR_TEXT.finderSpacesTab}
        </button>
      </div>

      <div className="flex flex-col gap-4 pb-6">
        {currentItems.map((item) => {
          const selected = (activeTab === "needs" ? finder.needs[item] : finder.spaces[item]) ?? [];
          const isEmpty = selected.length === 0;

          return (
            <div key={item} className="home-editor-card" data-testid={`finder-card-${item}`}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-bold text-[var(--admin-text-main)]">{item}</span>
                <span className="text-xs text-[var(--admin-text-muted)]">({selected.length}/20)</span>
              </div>

              {isEmpty && (
                <div className="home-editor-warning-box" data-testid={`empty-warning-${item}`}>
                  <AlertCircle className="w-4 h-4 shrink-0 text-[var(--admin-warning)]" />
                  <span>{HOME_EDITOR_TEXT.finderEmptyWarning}</span>
                </div>
              )}

              <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto p-1.5 border border-[var(--admin-card-border)] rounded-md">
                {categories.map((cat) => {
                  const isChecked = selected.includes(cat);
                  return (
                    <button key={cat} type="button" onClick={() => handleToggleCategory(item, cat)} aria-pressed={isChecked}
                      data-testid={`finder-chip-${item}-${cat}`}
                      className={`home-editor-chip ${isChecked ? "home-editor-chip-selected" : ""}`}>
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
