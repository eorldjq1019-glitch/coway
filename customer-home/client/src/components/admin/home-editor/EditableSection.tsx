import React from "react";
import type { SectionId } from "@shared/homeLayout";
import { HOME_EDITOR_TEXT } from "./homeEditorTexts";
import { ChevronUp, ChevronDown, Eye, EyeOff, Settings } from "lucide-react";

export interface EditableSectionProps {
  sectionId: SectionId;
  visible: boolean;
  isSelected: boolean;
  isHighlighted?: boolean;
  linkTestMode: boolean;
  isFirst: boolean;
  isLast: boolean;
  onSelect: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onToggleVisible: () => void;
  onOpenSettings?: () => void;
  children: React.ReactNode;
}

export function EditableSection({
  sectionId,
  visible,
  isSelected,
  isHighlighted = false,
  linkTestMode,
  isFirst,
  isLast,
  onSelect,
  onMoveUp,
  onMoveDown,
  onToggleVisible,
  onOpenSettings,
  children,
}: EditableSectionProps) {
  return (
    <section
      id={`home-section-${sectionId}`}
      data-section-id={sectionId}
      className={`home-editor-section-wrapper ${
        isSelected ? "home-editor-section-selected" : ""
      } ${isHighlighted ? "home-editor-section-highlighted" : ""} ${
        !visible ? "home-editor-section-hidden" : ""
      }`}
    >
      {isSelected && (
        <div
          className="home-editor-toolbar"
          role="toolbar"
          aria-label={HOME_EDITOR_TEXT.sectionNames[sectionId] || sectionId}
        >
          <span className="text-xs font-semibold text-[var(--admin-text-main)] truncate max-w-[120px] sm:max-w-none">
            {HOME_EDITOR_TEXT.sectionNames[sectionId] || sectionId}
          </span>
          {!visible && (
            <span className="home-editor-badge text-xs">
              {HOME_EDITOR_TEXT.badgeHidden}
            </span>
          )}
          {sectionId === "quickConsult" && (
            <span className="text-[11px] text-[var(--admin-text-muted)]">
              {HOME_EDITOR_TEXT.quickConsultNotice}
            </span>
          )}
          <div className="flex items-center gap-1 ml-auto">
            {(sectionId === "categoryShortcuts" ||
              sectionId === "productFinder" ||
              sectionId === "recommend" ||
              sectionId === "benefit" ||
              sectionId === "video" ||
              (sectionId === "hero" && isFirst)) && (
              <button
                type="button"
                aria-label={HOME_EDITOR_TEXT.sectionSettings}
                data-testid={`settings-btn-${sectionId}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenSettings?.();
                }}
                className="home-editor-btn"
              >
                <Settings className="w-5 h-5 text-[var(--admin-text-main)]" />
              </button>
            )}
            <button
              type="button"
              aria-label={HOME_EDITOR_TEXT.moveUp}
              disabled={isFirst || sectionId === "hero"}
              onClick={(e) => {
                e.stopPropagation();
                onMoveUp();
              }}
              className="home-editor-btn disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronUp className="w-5 h-5 text-[var(--admin-text-main)]" />
            </button>
            <button
              type="button"
              aria-label={HOME_EDITOR_TEXT.moveDown}
              disabled={isLast || sectionId === "hero"}
              onClick={(e) => {
                e.stopPropagation();
                onMoveDown();
              }}
              className="home-editor-btn disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronDown className="w-5 h-5 text-[var(--admin-text-main)]" />
            </button>
            <button
              type="button"
              aria-label={visible ? HOME_EDITOR_TEXT.hideSection : HOME_EDITOR_TEXT.showSection}
              disabled={sectionId === "quickConsult"}
              onClick={(e) => {
                e.stopPropagation();
                onToggleVisible();
              }}
              className="home-editor-btn disabled:opacity-30 disabled:cursor-not-allowed"
            >
              {visible ? (
                <Eye className="w-5 h-5 text-[var(--admin-text-main)]" />
              ) : (
                <EyeOff className="w-5 h-5 text-[var(--admin-text-main)]" />
              )}
            </button>
          </div>
        </div>
      )}

      {!linkTestMode && (
        <div
          className="home-editor-overlay"
          data-testid={`section-overlay-${sectionId}`}
          role="button"
          tabIndex={0}
          aria-label={HOME_EDITOR_TEXT.sectionNames[sectionId] || sectionId}
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
        />
      )}

      <div className="w-full">{children}</div>
    </section>
  );
}
