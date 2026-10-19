import React from "react";
import { Link } from "wouter";
import { adminPath } from "@/lib/adminPath";
import { HOME_EDITOR_TEXT } from "./homeEditorTexts";
import type { SaveStatus } from "./useHomeEditorState";
import {
  ArrowLeft,
  ArrowUpDown,
  Check,
  CheckCircle2,
  ExternalLink,
  History,
  Loader2,
  RefreshCw,
  Send,
  Smartphone,
} from "lucide-react";

export interface EditorTopBarProps {
  saveStatus: SaveStatus;
  conflict: boolean;
  linkTestMode: boolean;
  onToggleLinkTest: () => void;
  onOpenSortDrawer: () => void;
  onRunCheck: () => void;
  onOpenHistory: () => void;
  onPublish: () => void;
  onReload: () => void;
  isPresident: boolean;
  isPublishing?: boolean;
  onOpenPreview?: () => void;
}

export function EditorTopBar({
  saveStatus,
  conflict,
  linkTestMode,
  onToggleLinkTest,
  onOpenSortDrawer,
  onRunCheck,
  onOpenHistory,
  onPublish,
  onReload,
  isPresident,
  isPublishing = false,
  onOpenPreview,
}: EditorTopBarProps) {
  const handleOpenPreview = () => {
    if (onOpenPreview) {
      onOpenPreview();
      return;
    }
    const previewWin = window.open("/home-preview", "cowayHomePreview", "width=390,height=844");
    previewWin?.focus();
  };

  return (
    <header className="home-editor-topbar">
      <div className="flex items-center gap-3">
        <Link
          href={adminPath("/store-site")}
          aria-label={HOME_EDITOR_TEXT.backToStoreSite}
          className="home-editor-btn"
        >
          <ArrowLeft className="w-4 h-4 text-[var(--admin-text-main)]" />
        </Link>
        <h1 className="text-sm font-bold text-[var(--admin-text-main)] hidden sm:block">
          {HOME_EDITOR_TEXT.pageTitle}
        </h1>

        {conflict ? (
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[var(--admin-danger-text,#ef4444)]">
              {HOME_EDITOR_TEXT.conflictBanner}
            </span>
            <button
              type="button"
              onClick={onReload}
              className="home-editor-btn px-2.5 py-1 text-xs gap-1"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[var(--admin-text-main)]" />
              <span className="text-xs text-[var(--admin-text-main)]">
                {HOME_EDITOR_TEXT.conflictReloadBtn}
              </span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-xs text-[var(--admin-text-muted)]">
            {saveStatus === "saving" && (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--admin-text-muted)]" />
            )}
            {saveStatus === "saved" && (
              <Check className="w-3.5 h-3.5 text-[var(--admin-success-text,#10b981)]" />
            )}
            <span>
              {saveStatus === "saving"
                ? HOME_EDITOR_TEXT.saveStatusSaving
                : saveStatus === "failed"
                ? HOME_EDITOR_TEXT.saveStatusFailed
                : HOME_EDITOR_TEXT.saveStatusSaved}
            </span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleOpenPreview}
          aria-label={HOME_EDITOR_TEXT.mobilePreviewAria}
          data-testid="mobile-preview-btn"
          className="home-editor-btn gap-1.5"
        >
          <Smartphone className="w-4 h-4 text-[var(--admin-text-main)]" />
          <span className="hidden md:inline text-xs text-[var(--admin-text-main)]">
            {HOME_EDITOR_TEXT.mobilePreviewBtn}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleLinkTest}
          aria-pressed={linkTestMode}
          className={`home-editor-btn gap-1.5 ${
            linkTestMode
              ? "border-[var(--admin-accent,#0284c7)] bg-[var(--admin-card-bg)]"
              : ""
          }`}
        >
          <ExternalLink className="w-4 h-4 text-[var(--admin-text-main)]" />
          <span className="hidden md:inline text-xs text-[var(--admin-text-main)]">
            {linkTestMode
              ? HOME_EDITOR_TEXT.linkTestActive
              : HOME_EDITOR_TEXT.linkTestToggle}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenSortDrawer}
          className="home-editor-btn gap-1.5"
        >
          <ArrowUpDown className="w-4 h-4 text-[var(--admin-text-main)]" />
          <span className="hidden md:inline text-xs text-[var(--admin-text-main)]">
            {HOME_EDITOR_TEXT.sortDrawerBtn}
          </span>
        </button>

        <button
          type="button"
          onClick={onRunCheck}
          className="home-editor-btn gap-1.5"
        >
          <CheckCircle2 className="w-4 h-4 text-[var(--admin-text-main)]" />
          <span className="hidden md:inline text-xs text-[var(--admin-text-main)]">
            {HOME_EDITOR_TEXT.checkBtn}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenHistory}
          className="home-editor-btn gap-1.5"
        >
          <History className="w-4 h-4 text-[var(--admin-text-main)]" />
          <span className="hidden md:inline text-xs text-[var(--admin-text-main)]">
            {HOME_EDITOR_TEXT.historyBtn}
          </span>
        </button>

        {isPresident && (
          <button
            type="button"
            onClick={onPublish}
            disabled={isPublishing}
            className="home-editor-btn gap-1.5 font-semibold bg-[var(--admin-card-bg)] text-[var(--admin-text-main)] border-[var(--admin-card-border)] hover:bg-[var(--admin-hover-bg)] disabled:opacity-50"
          >
            {isPublishing ? (
              <Loader2 className="w-4 h-4 animate-spin text-[var(--admin-text-main)]" />
            ) : (
              <Send className="w-4 h-4 text-[var(--admin-text-main)]" />
            )}
            <span className="text-xs text-[var(--admin-text-main)]">
              {HOME_EDITOR_TEXT.publishBtn}
            </span>
          </button>
        )}
      </div>
    </header>
  );
}
