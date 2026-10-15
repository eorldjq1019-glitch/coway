import React, { useState } from "react";
import { toast } from "sonner";
import { Info } from "lucide-react";
import { trpc } from "@/lib/trpc";
import type { StoreCategoryNode } from "@shared/storeTypes";
import {
  buildCategoryForm,
  validateCategoryForm,
  moveInOrder,
  type CategoryFormData,
} from "@/lib/storeSiteAdminLogic";
import { STORE_SITE_TEXT } from "@/lib/storeSiteAdminTexts";
import { ConfirmActionDialog } from "../ConfirmActionDialog";
import { CategoryTree } from "./CategoryTree";
import { CategoryForm } from "./CategoryForm";

export function CategoryManagerTab() {
  const utils = trpc.useUtils();
  const categoryQuery = trpc.storeAdmin.categoryList.useQuery(undefined, { retry: false });
  const productsQuery = trpc.products.adminList.useQuery(undefined, { retry: false });

  const tree = categoryQuery.data ?? [];
  const allProducts = (productsQuery.data ?? []).map((p: any) => ({
    id: p.id,
    name: p.name,
    model: p.model,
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

  const handleSelectNode = (node: StoreCategoryNode) => {
    setForm(buildCategoryForm(node));
  };

  const handleNewRoot = () => {
    setForm(buildCategoryForm({ parentId: null }));
  };

  const handleNewSub = (parent: StoreCategoryNode) => {
    setForm(buildCategoryForm({ parentId: parent.id }));
  };

  const handleMove = (parentId: string | null, id: string, dir: "up" | "down") => {
    let siblings: StoreCategoryNode[] = [];
    if (parentId === null) {
      siblings = tree;
    } else {
      const parent = tree.find((t) => t.id === parentId);
      siblings = parent?.children ?? [];
    }
    const curIds = siblings.map((s) => s.id);
    const nextIds = moveInOrder(curIds, id, dir);
    reorderMutation.mutate({ parentId, orderedIds: nextIds });
  };

  const handleSave = () => {
    const check = validateCategoryForm(form);
    if (!check.valid) {
      const firstErr = Object.values(check.errors)[0];
      toast.error(firstErr);
      return;
    }
    upsertMutation.mutate({
      id: form.id,
      slug: form.slug,
      name: form.name,
      parentId: form.parentId,
      visible: form.visible,
      productCategories: form.productCategories,
      includeProductIds: form.includeProductIds,
      excludeProductIds: form.excludeProductIds,
    });
  };

  const isSubmitting =
    upsertMutation.isPending || deleteMutation.isPending || reorderMutation.isPending;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2 p-3 text-xs rounded-lg border bg-[var(--admin-card-bg)] border-[var(--admin-card-border)] text-[var(--admin-text-muted)]">
        <Info className="w-4 h-4 shrink-0" />
        <span>{STORE_SITE_TEXT.categoryNotice}</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        <div className="md:col-span-4">
          <CategoryTree
            tree={tree}
            selectedId={form.id ?? null}
            onSelect={handleSelectNode}
            onNewRoot={handleNewRoot}
            onNewSub={handleNewSub}
            onMove={handleMove}
            disabled={isSubmitting}
          />
        </div>

        <div className="md:col-span-8">
          <CategoryForm
            form={form}
            onChange={setForm}
            onSave={handleSave}
            onDeleteRequest={() => setDeleteOpen(true)}
            rootOptions={tree}
            allProducts={allProducts}
            isSubmitting={isSubmitting}
          />
        </div>
      </div>

      <ConfirmActionDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={STORE_SITE_TEXT.deleteCategoryConfirmTitle}
        description={STORE_SITE_TEXT.deleteCategoryConfirmMsg}
        confirmLabel={STORE_SITE_TEXT.deleteBtn}
        cancelLabel={STORE_SITE_TEXT.cancelBtn}
        danger
        pending={deleteMutation.isPending}
        onConfirm={() => {
          if (form.id) deleteMutation.mutate({ id: form.id });
        }}
      />
    </div>
  );
}
