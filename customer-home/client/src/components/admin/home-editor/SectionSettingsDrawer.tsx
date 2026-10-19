import React from "react";
import type { SectionId, HomeLayout, CategoryShortcutGroup, ProductFinderMap } from "@shared/homeLayout";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { ShortcutsSettings } from "./ShortcutsSettings";
import { FinderSettings } from "./FinderSettings";
import { RecommendSettings } from "./RecommendSettings";
import { ExternalSectionSettings } from "./ExternalSectionSettings";
import { HOME_EDITOR_TEXT } from "./homeEditorTexts";

export interface SectionSettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  sectionId: SectionId | null;
  layout: HomeLayout;
  onUpdateShortcuts: (shortcuts: CategoryShortcutGroup[]) => void;
  onUpdateFinder: (finder: ProductFinderMap) => void;
  onUpdateRecommendProductIds?: (productIds: string[]) => void;
  isSuperAdmin?: boolean;
}

export function SectionSettingsDrawer({
  isOpen,
  onClose,
  sectionId,
  layout,
  onUpdateShortcuts,
  onUpdateFinder,
  onUpdateRecommendProductIds,
  isSuperAdmin = false,
}: SectionSettingsDrawerProps) {
  if (!sectionId) return null;

  const isExternal = sectionId === "hero" || sectionId === "benefit" || sectionId === "video";

  const title =
    sectionId === "categoryShortcuts"
      ? HOME_EDITOR_TEXT.shortcutsSettingsTitle
      : sectionId === "productFinder"
      ? HOME_EDITOR_TEXT.finderSettingsTitle
      : sectionId === "recommend"
      ? HOME_EDITOR_TEXT.recommendSettingsTitle
      : HOME_EDITOR_TEXT.sectionNames[sectionId] || HOME_EDITOR_TEXT.sectionSettings;

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        className={`w-full ${isExternal ? "sm:max-w-[720px] home-editor-drawer-wide" : "sm:max-w-md"} p-0 overflow-hidden bg-[var(--admin-card-bg)] border-[var(--admin-card-border)]`}
        data-testid="section-settings-drawer"
      >
        <SheetHeader className="sr-only">
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{HOME_EDITOR_TEXT.pageSubtitle}</SheetDescription>
        </SheetHeader>

        <div className="h-full overflow-y-auto">
          {isExternal && (
            <ExternalSectionSettings
              sectionId={sectionId}
              isSuperAdmin={isSuperAdmin}
            />
          )}

          {sectionId === "categoryShortcuts" && (
            <ShortcutsSettings
              shortcuts={layout.categoryShortcuts}
              onChange={onUpdateShortcuts}
            />
          )}

          {sectionId === "productFinder" && (
            <FinderSettings
              finder={layout.productFinder}
              onChange={onUpdateFinder}
            />
          )}

          {sectionId === "recommend" && (
            <RecommendSettings
              productIds={layout.recommendProductIds ?? []}
              onChange={(ids) => onUpdateRecommendProductIds?.(ids)}
            />
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

