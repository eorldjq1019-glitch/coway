import React from "react";
import type { SectionId } from "@shared/homeLayout";
import { HOME_EDITOR_TEXT } from "./homeEditorTexts";
import { ChevronUp, ChevronDown, Eye, EyeOff, X } from "lucide-react";

export interface SortDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  sections: Array<{ id: SectionId; visible: boolean }>;
  onMoveUp: (sectionId: SectionId) => void;
  onMoveDown: (sectionId: SectionId) => void;
  onToggleVisible: (sectionId: SectionId) => void;
}

export function SortDrawer({
  isOpen,
  onClose,
  sections,
  onMoveUp,
  onMoveDown,
  onToggleVisible,
}: SortDrawerProps) {
  if (!isOpen) return null;

  return (
    <div className="home-editor-drawer-overlay" onClick={onClose}>
      <div
        className="home-editor-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={HOME_EDITOR_TEXT.sortDrawerTitle}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 border-b border-[var(--admin-card-border)]">
          <h2 className="text-sm font-bold text-[var(--admin-text-main)]">
            {HOME_EDITOR_TEXT.sortDrawerTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={HOME_EDITOR_TEXT.close}
            className="home-editor-btn"
          >
            <X className="w-4 h-4 text-[var(--admin-text-main)]" />
          </button>
        </div>

        <div className="p-3 text-xs text-[var(--admin-text-muted)] border-b border-[var(--admin-card-border)] flex flex-col gap-1">
          <p>{HOME_EDITOR_TEXT.sortDrawerDesc}</p>
          <p className="text-[11px]">{HOME_EDITOR_TEXT.heroFixedNotice}</p>
        </div>

        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-2">
          {sections.map((section, idx) => {
            const isHero = section.id === "hero";
            const isQuickConsult = section.id === "quickConsult";
            const isFirst = idx <= 1; // hero is 0, so next cannot move up before hero
            const isLast = idx === sections.length - 1;

            return (
              <div
                key={section.id}
                className="flex items-center justify-between p-2.5 rounded border border-[var(--admin-card-border)] bg-[var(--admin-card-bg)]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-semibold text-[var(--admin-text-main)] truncate">
                    {HOME_EDITOR_TEXT.sectionNames[section.id] || section.id}
                  </span>
                  {!section.visible && (
                    <span className="home-editor-badge text-[11px]">
                      {HOME_EDITOR_TEXT.badgeHidden}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={
                      section.visible
                        ? HOME_EDITOR_TEXT.hideSection
                        : HOME_EDITOR_TEXT.showSection
                    }
                    disabled={isQuickConsult}
                    onClick={() => onToggleVisible(section.id)}
                    className="home-editor-btn disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    {section.visible ? (
                      <Eye className="w-4 h-4 text-[var(--admin-text-main)]" />
                    ) : (
                      <EyeOff className="w-4 h-4 text-[var(--admin-text-main)]" />
                    )}
                  </button>

                  <button
                    type="button"
                    aria-label={HOME_EDITOR_TEXT.moveUp}
                    disabled={isHero || isFirst}
                    onClick={() => onMoveUp(section.id)}
                    className="home-editor-btn disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <ChevronUp className="w-4 h-4 text-[var(--admin-text-main)]" />
                  </button>

                  <button
                    type="button"
                    aria-label={HOME_EDITOR_TEXT.moveDown}
                    disabled={isHero || isLast}
                    onClick={() => onMoveDown(section.id)}
                    className="home-editor-btn disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <ChevronDown className="w-4 h-4 text-[var(--admin-text-main)]" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
