import React from "react";
import { Folder, FolderPlus, Plus, ChevronUp, ChevronDown, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { StoreCategoryNode } from "@shared/storeTypes";
import { STORE_SITE_TEXT } from "@/lib/storeSiteAdminTexts";

interface CategoryTreeProps {
  tree: StoreCategoryNode[];
  selectedId: string | null;
  onSelect: (node: StoreCategoryNode) => void;
  onNewRoot: () => void;
  onNewSub: (parent: StoreCategoryNode) => void;
  onMove: (parentId: string | null, id: string, dir: "up" | "down") => void;
  disabled?: boolean;
}

export function CategoryTree({
  tree,
  selectedId,
  onSelect,
  onNewRoot,
  onNewSub,
  onMove,
  disabled = false,
}: CategoryTreeProps) {
  return (
    <div className="flex flex-col gap-3 p-4 rounded-lg border bg-[var(--admin-card-bg)] border-[var(--admin-border)]">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-[var(--admin-text-main)]">
          {STORE_SITE_TEXT.tabCategories}
        </span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7 text-xs flex items-center gap-1"
          onClick={onNewRoot}
          disabled={disabled}
        >
          <Plus className="w-3.5 h-3.5" />
          {STORE_SITE_TEXT.newRootCategory}
        </Button>
      </div>

      <div className="flex flex-col gap-1 overflow-y-auto max-h-[500px]">
        {tree.length === 0 ? (
          <div className="py-8 text-center text-xs text-[var(--admin-text-muted)]">
            {STORE_SITE_TEXT.emptyCategories}
          </div>
        ) : (
          tree.map((root, rootIdx) => (
            <div key={root.id} className="flex flex-col gap-1">
              <div
                className={`flex items-center justify-between p-2 rounded cursor-pointer transition-colors text-xs ${
                  selectedId === root.id
                    ? "bg-[var(--admin-primary-soft,#f1f5f9)] font-medium"
                    : "hover:bg-[var(--admin-hover-bg,#f8fafc)]"
                }`}
                onClick={() => onSelect(root)}
              >
                <div className="flex items-center gap-2 truncate">
                  <Folder className="w-3.5 h-3.5 shrink-0 text-[var(--admin-text-muted)]" />
                  <span className="truncate text-[var(--admin-text-main)]">{root.name}</span>
                  {!root.visible && (
                    <EyeOff className="w-3 h-3 text-[var(--admin-text-muted)]" />
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    title={STORE_SITE_TEXT.newSubCategory}
                    disabled={disabled}
                    onClick={() => onNewSub(root)}
                    className="p-1 rounded hover:bg-[var(--admin-hover-bg,#f1f5f9)] text-[var(--admin-text-muted)]"
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title={STORE_SITE_TEXT.moveUp}
                    disabled={disabled || rootIdx === 0}
                    onClick={() => onMove(null, root.id, "up")}
                    className="p-1 rounded hover:bg-[var(--admin-hover-bg,#f1f5f9)] text-[var(--admin-text-muted)] disabled:opacity-30"
                  >
                    <ChevronUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title={STORE_SITE_TEXT.moveDown}
                    disabled={disabled || rootIdx === tree.length - 1}
                    onClick={() => onMove(null, root.id, "down")}
                    className="p-1 rounded hover:bg-[var(--admin-hover-bg,#f1f5f9)] text-[var(--admin-text-muted)] disabled:opacity-30"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {root.children && root.children.length > 0 && (
                <div className="pl-5 flex flex-col gap-1 border-l ml-3 border-[var(--admin-border)]">
                  {root.children.map((child, childIdx) => (
                    <div
                      key={child.id}
                      className={`flex items-center justify-between p-1.5 rounded cursor-pointer transition-colors text-xs ${
                        selectedId === child.id
                          ? "bg-[var(--admin-primary-soft,#f1f5f9)] font-medium"
                          : "hover:bg-[var(--admin-hover-bg,#f8fafc)]"
                      }`}
                      onClick={() => onSelect(child)}
                    >
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="truncate text-[var(--admin-text-main)]">{child.name}</span>
                        {!child.visible && (
                          <EyeOff className="w-3 h-3 text-[var(--admin-text-muted)]" />
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          title={STORE_SITE_TEXT.moveUp}
                          disabled={disabled || childIdx === 0}
                          onClick={() => onMove(root.id, child.id, "up")}
                          className="p-1 rounded hover:bg-[var(--admin-hover-bg,#f1f5f9)] text-[var(--admin-text-muted)] disabled:opacity-30"
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title={STORE_SITE_TEXT.moveDown}
                          disabled={disabled || childIdx === root.children.length - 1}
                          onClick={() => onMove(root.id, child.id, "down")}
                          className="p-1 rounded hover:bg-[var(--admin-hover-bg,#f1f5f9)] text-[var(--admin-text-muted)] disabled:opacity-30"
                        >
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
  );
}
