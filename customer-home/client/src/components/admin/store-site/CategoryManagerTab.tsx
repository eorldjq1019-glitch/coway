import React, { useState } from "react";
import { toast } from "sonner";
import { Info, Folder, FolderPlus, Plus, ChevronUp, ChevronDown, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import type { StoreCategoryNode } from "@shared/storeTypes";
import {
  buildCategoryForm, validateCategoryForm, moveInOrder, type CategoryFormData,
} from "@/lib/storeSiteAdminLogic";
import { STORE_SITE_TEXT } from "@/lib/storeSiteAdminTexts";
import { ConfirmActionDialog } from "../ConfirmActionDialog";
import { CategoryForm } from "./CategoryForm";
import { CategoryBestPicker } from "./CategoryBestPicker";
import { AdminStorefrontLink } from "../AdminStorefrontLink";

export function CategoryManagerTab() {
  const utils = trpc.useUtils();
  const categoryQuery = trpc.storeAdmin.categoryList.useQuery(undefined, { retry: false });
  const productsQuery = trpc.products.adminList.useQuery(undefined, { retry: false });

  const tree = categoryQuery.data ?? [];
  const allProducts = (productsQuery.data ?? []).map((p: any) => ({
    id: p.id, name: p.name, model: p.model,
  }));

  const [form, setForm] = useState<CategoryFormData>(buildCategoryForm());
  const [deleteOpen, setDeleteOpen] = useState(false);

  const upsertMutation = trpc.storeAdmin.categoryUpsert.useMutation({
    onSuccess: () => {
      toast.success(STORE_SITE_TEXT.savedSuccess);
      utils.storeAdmin.categoryList.invalidate();
    },
    onError: (err) => toast.error(err.message || STORE_SITE_TEXT.actionFailed),
  });

  const deleteMutation = trpc.storeAdmin.categoryDelete.useMutation({
    onSuccess: () => {
      toast.success(STORE_SITE_TEXT.deletedSuccess);
      setDeleteOpen(false);
      setForm(buildCategoryForm());
      utils.storeAdmin.categoryList.invalidate();
    },
    onError: (err) => toast.error(err.message || STORE_SITE_TEXT.actionFailed),
  });

  const reorderMutation = trpc.storeAdmin.categoryReorder.useMutation({
    onSuccess: () => {
      toast.success(STORE_SITE_TEXT.reorderSuccess);
      utils.storeAdmin.categoryList.invalidate();
    },
    onError: (err) => toast.error(err.message || STORE_SITE_TEXT.actionFailed),
  });

  const handleSelectNode = (node: StoreCategoryNode) => setForm(buildCategoryForm(node));
  const handleNewRoot = () => setForm(buildCategoryForm({ parentId: null }));
  const handleNewSub = (parent: StoreCategoryNode) => setForm(buildCategoryForm({ parentId: parent.id }));

  const handleMove = (parentId: string | null, id: string, dir: "up" | "down") => {
    const siblings = parentId === null ? tree : (tree.find((t) => t.id === parentId)?.children ?? []);
    const nextIds = moveInOrder(siblings.map((s) => s.id), id, dir);
    reorderMutation.mutate({ parentId, orderedIds: nextIds });
  };

  const handleSave = () => {
    const check = validateCategoryForm(form);
    if (!check.valid) { toast.error(Object.values(check.errors)[0]); return; }
    upsertMutation.mutate({
      id: form.id, slug: form.slug, name: form.name, parentId: form.parentId, visible: form.visible,
      productCategories: form.productCategories, includeProductIds: form.includeProductIds, excludeProductIds: form.excludeProductIds,
      bestProductIds: form.bestProductIds,
    });
  };

  const isSubmitting = upsertMutation.isPending || deleteMutation.isPending || reorderMutation.isPending;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2 p-3 text-xs rounded-lg border bg-[var(--admin-card-bg)] border-[var(--admin-card-border)] text-[var(--admin-text-muted)]">
        <Info className="w-4 h-4 shrink-0" />
        <span>{STORE_SITE_TEXT.categoryNotice}</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        <div className="md:col-span-4 flex flex-col gap-3 p-4 rounded-lg border bg-[var(--admin-card-bg)] border-[var(--admin-card-border)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--admin-text-main)]">{STORE_SITE_TEXT.tabCategories}</span>
            <Button type="button" size="sm" variant="outline" className="h-7 text-xs flex items-center gap-1" onClick={handleNewRoot} disabled={isSubmitting}>
              <Plus className="w-3.5 h-3.5" /> {STORE_SITE_TEXT.newRootCategory}
            </Button>
          </div>

          <div className="flex flex-col gap-1 overflow-y-auto max-h-[500px]">
            {tree.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--admin-text-muted)]">{STORE_SITE_TEXT.emptyCategories}</div>
            ) : (
              tree.map((root, rootIdx) => (
                <div key={root.id} className="flex flex-col gap-1">
                  <div
                    className={`flex items-center justify-between p-2 rounded cursor-pointer transition-colors text-xs ${form.id === root.id ? "bg-[var(--admin-success-soft)] font-medium" : "hover:bg-[var(--admin-bg)]"}`}
                    onClick={() => handleSelectNode(root)}
                  >
                    <div className="flex items-center gap-1.5 truncate">
                      <Folder className="w-3.5 h-3.5 shrink-0 text-[var(--admin-text-muted)]" />
                      <span className="truncate text-[var(--admin-text-main)]">{root.name}</span>
                      {!root.visible && <EyeOff className="w-3 h-3 text-[var(--admin-text-muted)]" />}
                      <AdminStorefrontLink href={`/c/${root.slug}`} disabled={!root.visible} />
                    </div>
                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button type="button" title={STORE_SITE_TEXT.newSubCategory} disabled={isSubmitting} onClick={() => handleNewSub(root)} className="p-1 rounded hover:bg-[var(--admin-bg)] text-[var(--admin-text-muted)]">
                        <FolderPlus className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" title={STORE_SITE_TEXT.moveUp} disabled={isSubmitting || rootIdx === 0} onClick={() => handleMove(null, root.id, "up")} className="p-1 rounded hover:bg-[var(--admin-bg)] text-[var(--admin-text-muted)] disabled:opacity-30">
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" title={STORE_SITE_TEXT.moveDown} disabled={isSubmitting || rootIdx === tree.length - 1} onClick={() => handleMove(null, root.id, "down")} className="p-1 rounded hover:bg-[var(--admin-bg)] text-[var(--admin-text-muted)] disabled:opacity-30">
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {root.children && root.children.length > 0 && (
                    <div className="pl-5 flex flex-col gap-1 border-l ml-3 border-[var(--admin-card-border)]">
                      {root.children.map((child, childIdx) => (
                        <div
                          key={child.id}
                          className={`flex items-center justify-between p-1.5 rounded cursor-pointer transition-colors text-xs ${form.id === child.id ? "bg-[var(--admin-success-soft)] font-medium" : "hover:bg-[var(--admin-bg)]"}`}
                          onClick={() => handleSelectNode(child)}
                        >
                          <div className="flex items-center gap-1.5 truncate">
                            <span className="truncate text-[var(--admin-text-main)]">{child.name}</span>
                            {!child.visible && <EyeOff className="w-3 h-3 text-[var(--admin-text-muted)]" />}
                            <AdminStorefrontLink href={`/c/${child.slug}`} disabled={!child.visible} />
                          </div>
                          <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                            <button type="button" title={STORE_SITE_TEXT.moveUp} disabled={isSubmitting || childIdx === 0} onClick={() => handleMove(root.id, child.id, "up")} className="p-1 rounded hover:bg-[var(--admin-bg)] text-[var(--admin-text-muted)] disabled:opacity-30">
                              <ChevronUp className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" title={STORE_SITE_TEXT.moveDown} disabled={isSubmitting || childIdx === root.children.length - 1} onClick={() => handleMove(root.id, child.id, "down")} className="p-1 rounded hover:bg-[var(--admin-bg)] text-[var(--admin-text-muted)] disabled:opacity-30">
                              <ChevronDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        <div className="md:col-span-8 flex flex-col gap-4">
          <CategoryForm
            form={form} onChange={setForm} onSave={handleSave} onDeleteRequest={() => setDeleteOpen(true)}
            rootOptions={tree} allProducts={allProducts} isSubmitting={isSubmitting}
          />
          <CategoryBestPicker
            parentId={form.parentId}
            bestProductIds={form.bestProductIds ?? []}
            onChange={(ids) => setForm((prev) => ({ ...prev, bestProductIds: ids }))}
            allProducts={allProducts}
            disabled={isSubmitting}
          />
        </div>
      </div>

      <ConfirmActionDialog
        open={deleteOpen} onOpenChange={setDeleteOpen} title={STORE_SITE_TEXT.deleteCategoryConfirmTitle}
        description={STORE_SITE_TEXT.deleteCategoryConfirmMsg} confirmLabel={STORE_SITE_TEXT.deleteBtn}
        cancelLabel={STORE_SITE_TEXT.cancelBtn} danger pending={deleteMutation.isPending}
        onConfirm={() => { if (form.id) deleteMutation.mutate({ id: form.id }); }}
      />
    </div>
  );
}
