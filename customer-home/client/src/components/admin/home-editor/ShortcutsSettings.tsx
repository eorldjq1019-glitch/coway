import React, { useState, useEffect, useMemo } from "react";
import type { CategoryShortcutGroup } from "@shared/homeLayout";
import { trpc } from "@/lib/trpc";
import { HOME_EDITOR_TEXT } from "./homeEditorTexts";
import { ChevronUp, ChevronDown, Trash2, Plus, AlertCircle } from "lucide-react";

export interface ShortcutsSettingsProps {
  shortcuts: CategoryShortcutGroup[];
  onChange: (shortcuts: CategoryShortcutGroup[]) => void;
}

function validateShortcut(item: CategoryShortcutGroup) {
  const isNameValid = item.name.length >= 1 && item.name.length <= 20 && !/[<>]/.test(item.name);
  const isQueryValid = item.fallbackQuery.length >= 1 && item.fallbackQuery.length <= 30 && !/[<>]/.test(item.fallbackQuery);
  const isSubCatsValid = item.subCategories.length <= 10;
  return { isNameValid, isQueryValid, isSubCatsValid, isValid: isNameValid && isQueryValid && isSubCatsValid };
}

export function ShortcutsSettings({ shortcuts, onChange }: ShortcutsSettingsProps) {
  const [items, setItems] = useState<CategoryShortcutGroup[]>(shortcuts);

  useEffect(() => { setItems(shortcuts); }, [shortcuts]);

  const productsQuery = trpc.products.adminList.useQuery(undefined, { staleTime: 60_000, retry: false });

  const categories = useMemo(() => {
    const set = new Set<string>();
    (productsQuery.data ?? []).forEach((p) => p?.category?.trim() && set.add(p.category.trim()));
    return Array.from(set).sort((a, b) => a.localeCompare(b, "ko"));
  }, [productsQuery.data]);

  const applyChanges = (next: CategoryShortcutGroup[]) => {
    setItems(next);
    if (next.every((it) => validateShortcut(it).isValid)) onChange(next);
  };

  const handleUpdate = (idx: number, f: "name" | "fallbackQuery", v: string) =>
    applyChanges(items.map((it, i) => (i === idx ? { ...it, [f]: v } : it)));

  const handleToggleSub = (idx: number, cat: string) => {
    const it = items[idx];
    if (!it) return;
    const exists = it.subCategories.includes(cat);
    if (!exists && it.subCategories.length >= 10) return;
    const sub = exists ? it.subCategories.filter((c) => c !== cat) : [...it.subCategories, cat];
    applyChanges(items.map((x, i) => (i === idx ? { ...x, subCategories: sub } : x)));
  };

  const handleAdd = () => items.length < 8 && applyChanges([
    ...items,
    { name: HOME_EDITOR_TEXT.defaultNewShortcutName, subCategories: [], fallbackQuery: HOME_EDITOR_TEXT.defaultNewShortcutQuery },
  ]);
  const handleDelete = (idx: number) => items.length > 4 && applyChanges(items.filter((_, i) => i !== idx));
  const handleMove = (idx: number, dir: -1 | 1) => {
    const t = idx + dir;
    if (t < 0 || t >= items.length) return;
    const next = [...items];
    const [m] = next.splice(idx, 1);
    next.splice(t, 0, m);
    applyChanges(next);
  };

  return (
    <div className="home-editor-drawer-content">
      <div className="mb-4">
        <h2 className="text-base font-bold text-[var(--admin-text-main)]">{HOME_EDITOR_TEXT.shortcutsSettingsTitle}</h2>
        <p className="text-xs text-[var(--admin-text-muted)] mt-1">{HOME_EDITOR_TEXT.shortcutsSettingsDesc}</p>
      </div>

      {items.length <= 4 && (
        <div className="home-editor-warning-box">
          <AlertCircle className="w-4 h-4 shrink-0 text-[var(--admin-warning)]" />
          <span>{HOME_EDITOR_TEXT.shortcutsMinNotice}</span>
        </div>
      )}

      <div className="flex flex-col gap-3">
        {items.map((item, index) => {
          const val = validateShortcut(item);
          return (
            <div key={index} className="home-editor-card" data-testid={`shortcut-item-${index}`}>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-[var(--admin-text-muted)]">#{index + 1}</span>
                <div className="flex items-center gap-1">
                  <button type="button" aria-label={HOME_EDITOR_TEXT.moveUp} disabled={index === 0}
                    onClick={() => handleMove(index, -1)} className="home-editor-btn !min-w-[32px] !min-h-[32px] !p-1 disabled:opacity-30">
                    <ChevronUp className="w-4 h-4 text-[var(--admin-text-main)]" />
                  </button>
                  <button type="button" aria-label={HOME_EDITOR_TEXT.moveDown} disabled={index === items.length - 1}
                    onClick={() => handleMove(index, 1)} className="home-editor-btn !min-w-[32px] !min-h-[32px] !p-1 disabled:opacity-30">
                    <ChevronDown className="w-4 h-4 text-[var(--admin-text-main)]" />
                  </button>
                  <button type="button" aria-label={HOME_EDITOR_TEXT.shortcutsDeleteBtn} data-testid={`delete-shortcut-${index}`}
                    disabled={items.length <= 4} onClick={() => handleDelete(index)} className="home-editor-btn !min-w-[32px] !min-h-[32px] !p-1 disabled:opacity-30">
                    <Trash2 className="w-4 h-4 text-[var(--admin-danger-text,#ef4444)]" />
                  </button>
                </div>
              </div>

              <div className="home-editor-form-group">
                <label className="text-xs font-medium text-[var(--admin-text-main)]">{HOME_EDITOR_TEXT.shortcutsNameLabel}</label>
                <input type="text" value={item.name} aria-label={`${HOME_EDITOR_TEXT.shortcutsNameLabel} ${index + 1}`}
                  placeholder={HOME_EDITOR_TEXT.shortcutsNamePlaceholder} onChange={(e) => handleUpdate(index, "name", e.target.value)}
                  className={`home-editor-input ${!val.isNameValid ? "home-editor-input-error" : ""}`} />
                {!val.isNameValid && <span className="home-editor-error-text" data-testid={`error-name-${index}`}>{HOME_EDITOR_TEXT.shortcutsErrorName}</span>}
              </div>

              <div className="home-editor-form-group">
                <label className="text-xs font-medium text-[var(--admin-text-main)]">{HOME_EDITOR_TEXT.shortcutsQueryLabel}</label>
                <input type="text" value={item.fallbackQuery} aria-label={`${HOME_EDITOR_TEXT.shortcutsQueryLabel} ${index + 1}`}
                  placeholder={HOME_EDITOR_TEXT.shortcutsQueryPlaceholder} onChange={(e) => handleUpdate(index, "fallbackQuery", e.target.value)}
                  className={`home-editor-input ${!val.isQueryValid ? "home-editor-input-error" : ""}`} />
                {!val.isQueryValid && <span className="home-editor-error-text" data-testid={`error-query-${index}`}>{HOME_EDITOR_TEXT.shortcutsErrorQuery}</span>}
              </div>

              <div className="home-editor-form-group !mb-0">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-[var(--admin-text-main)]">{HOME_EDITOR_TEXT.shortcutsSubCatsLabel}</label>
                  <span className="text-[11px] text-[var(--admin-text-muted)]">({item.subCategories.length}/10)</span>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-1 border border-[var(--admin-card-border)] rounded-md">
                  {categories.map((cat) => {
                    const isSelected = item.subCategories.includes(cat);
                    return (
                      <button key={cat} type="button" onClick={() => handleToggleSub(index, cat)} aria-pressed={isSelected}
                        data-testid={`shortcut-chip-${index}-${cat}`}
                        className={`home-editor-chip ${isSelected ? "home-editor-chip-selected" : ""}`}>
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 pb-6">
        <button type="button" data-testid="add-shortcut-btn" disabled={items.length >= 8} onClick={handleAdd}
          className="home-editor-btn w-full gap-2 font-medium disabled:opacity-40">
          <Plus className="w-4 h-4 text-[var(--admin-text-main)]" />
          <span className="text-xs text-[var(--admin-text-main)]">{HOME_EDITOR_TEXT.shortcutsAddBtn}</span>
        </button>
      </div>
    </div>
  );
}
