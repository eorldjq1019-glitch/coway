import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CATEGORY_LABELS } from "@shared/categoryLabels";
import type { StoreCategoryNode } from "@shared/storeTypes";
import type { CategoryFormData } from "@/lib/storeSiteAdminLogic";
import { STORE_SITE_TEXT } from "@/lib/storeSiteAdminTexts";
import { CategoryProductPicker } from "./CategoryProductPicker";

interface CategoryFormProps {
  form: CategoryFormData;
  onChange: (f: CategoryFormData) => void;
  onSave: () => void;
  onDeleteRequest: () => void;
  rootOptions: StoreCategoryNode[];
  allProducts: Array<{ id: string; name?: string; model?: string }>;
  isSubmitting: boolean;
}

export function CategoryForm({
  form,
  onChange,
  onSave,
  onDeleteRequest,
  rootOptions,
  allProducts,
  isSubmitting,
}: CategoryFormProps) {
  const isEditing = Boolean(form.id);
  const [productSearch, setProductSearch] = useState("");

  const toggleCategoryCode = (code: string) => {
    const next = form.productCategories.includes(code)
      ? form.productCategories.filter((c) => c !== code)
      : [...form.productCategories, code];
    onChange({ ...form, productCategories: next });
  };

  const addIncludeProduct = (pid: string) => {
    if (!form.includeProductIds.includes(pid)) {
      onChange({
        ...form,
        includeProductIds: [...form.includeProductIds, pid],
        excludeProductIds: form.excludeProductIds.filter((id) => id !== pid),
      });
    }
  };

  const removeIncludeProduct = (pid: string) => {
    onChange({ ...form, includeProductIds: form.includeProductIds.filter((id) => id !== pid) });
  };

  const addExcludeProduct = (pid: string) => {
    if (!form.excludeProductIds.includes(pid)) {
      onChange({
        ...form,
        excludeProductIds: [...form.excludeProductIds, pid],
        includeProductIds: form.includeProductIds.filter((id) => id !== pid),
      });
    }
  };

  const removeExcludeProduct = (pid: string) => {
    onChange({ ...form, excludeProductIds: form.excludeProductIds.filter((id) => id !== pid) });
  };

  return (
    <div className="flex flex-col gap-4 p-4 rounded-lg border bg-[var(--admin-card-bg)] border-[var(--admin-card-border)]">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-[var(--admin-text-main)]">
            {STORE_SITE_TEXT.categoryName} *
          </label>
          <Input
            value={form.name}
            onChange={(e) => onChange({ ...form, name: e.target.value })}
            placeholder={STORE_SITE_TEXT.categoryName}
            className="h-8 text-xs"
            disabled={isSubmitting}
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-[var(--admin-text-main)]">
            {STORE_SITE_TEXT.categorySlug} *
          </label>
          <Input
            value={form.slug}
            onChange={(e) => onChange({ ...form, slug: e.target.value })}
            placeholder="e.g. water-purifier"
            className="h-8 text-xs font-mono"
            disabled={isEditing || isSubmitting}
          />
          <span className="text-[11px] text-[var(--admin-text-muted)]">
            {isEditing ? STORE_SITE_TEXT.slugHelpEdit : STORE_SITE_TEXT.slugHelpNew}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold text-[var(--admin-text-main)]">
            {STORE_SITE_TEXT.parentCategory}
          </label>
          <select
            value={form.parentId ?? ""}
            onChange={(e) => onChange({ ...form, parentId: e.target.value ? e.target.value : null })}
            className="h-8 text-xs px-2 border rounded bg-transparent border-[var(--admin-card-border)] text-[var(--admin-text-main)]"
            disabled={isSubmitting}
          >
            <option value="">{STORE_SITE_TEXT.parentNone}</option>
            {rootOptions
              .filter((r) => r.id !== form.id)
              .map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.slug})
                </option>
              ))}
          </select>
        </div>

        <div className="flex items-center gap-2 pt-5">
          <label className="text-xs flex items-center gap-2 cursor-pointer text-[var(--admin-text-main)]">
            <input
              type="checkbox"
              checked={form.visible}
              onChange={(e) => onChange({ ...form, visible: e.target.checked })}
              disabled={isSubmitting}
            />
            {STORE_SITE_TEXT.visible}
          </label>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-semibold text-[var(--admin-text-main)]">
          {STORE_SITE_TEXT.productCategories}
        </label>
        <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 border rounded border-[var(--admin-card-border)]">
          {Object.entries(CATEGORY_LABELS).map(([code, label]) => {
            const active = form.productCategories.includes(code);
            return (
              <button
                key={code}
                type="button"
                onClick={() => toggleCategoryCode(code)}
                disabled={isSubmitting}
                className={`px-2 py-0.5 text-xs rounded border transition-colors ${
                  active
                    ? "bg-[var(--admin-accent,#0284c7)] text-[var(--admin-on-accent,#ffffff)] border-transparent"
                    : "bg-transparent text-[var(--admin-text-muted)] border-[var(--admin-card-border)] hover:bg-[var(--admin-bg)]"
                }`}
              >
                {label} ({code})
              </button>
            );
          })}
        </div>
      </div>

      <CategoryProductPicker
        productSearch={productSearch}
        onSearchChange={setProductSearch}
        allProducts={allProducts}
        includeProductIds={form.includeProductIds}
        excludeProductIds={form.excludeProductIds}
        onIncludeAdd={addIncludeProduct}
        onIncludeRemove={removeIncludeProduct}
        onExcludeAdd={addExcludeProduct}
        onExcludeRemove={removeExcludeProduct}
        disabled={isSubmitting}
      />

      <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--admin-card-border)]">
        {isEditing && (
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={onDeleteRequest}
            disabled={isSubmitting}
            className="text-xs h-8"
          >
            {STORE_SITE_TEXT.deleteBtn}
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          onClick={onSave}
          disabled={isSubmitting}
          className="text-xs h-8"
        >
          {STORE_SITE_TEXT.saveBtn}
        </Button>
      </div>
    </div>
  );
}
