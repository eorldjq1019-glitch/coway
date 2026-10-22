import React from "react";
import type { SectionId } from "@shared/homeLayout";
import { HOME_EDITOR_TEXT } from "./homeEditorTexts";
import { AlertTriangle, CheckCircle, Loader2, X } from "lucide-react";

export interface HomeLayoutIssueItem {
  sectionId: SectionId | "*";
  code: string;
  message: string;
}

export interface IssuesPanelProps {
  isOpen: boolean;
  onClose: () => void;
  issues: HomeLayoutIssueItem[];
  isLoading: boolean;
  onSelectIssue: (sectionId: SectionId | "*") => void;
  onPublishAnyway?: () => void;
  isPresident: boolean;
  checkFailed?: boolean;
  onRetryCheck?: () => void;
}

export function IssuesPanel({
  isOpen,
  onClose,
  issues,
  isLoading,
  onSelectIssue,
  onPublishAnyway,
  isPresident,
  checkFailed = false,
  onRetryCheck,
}: IssuesPanelProps) {
  if (!isOpen) return null;

  return (
    <div
      className="home-editor-issues-panel"
      role="dialog"
      aria-modal="true"
      aria-label={HOME_EDITOR_TEXT.issuesTitle}
    >
      <div className="flex items-center justify-between p-3 border-b border-[var(--admin-card-border)]">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-[var(--admin-warning-text,#f59e0b)]" />
          <h2 className="text-sm font-bold text-[var(--admin-text-main)]">
            {HOME_EDITOR_TEXT.issuesTitle}
          </h2>
          {issues.length > 0 && (
            <span className="home-editor-badge text-xs">
              {issues.length}
              {HOME_EDITOR_TEXT.issueCountSuffix}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={HOME_EDITOR_TEXT.close}
          className="home-editor-btn"
        >
          <X className="w-4 h-4 text-[var(--admin-text-main)]" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2">
        {isLoading ? (
          <div className="p-6 text-center text-xs text-[var(--admin-text-muted)] flex flex-col items-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-[var(--admin-text-muted)]" />
          </div>
        ) : checkFailed ? (
          <div className="p-6 text-center text-xs text-[var(--admin-text-main)] flex flex-col items-center justify-center gap-3">
            <AlertTriangle className="w-5 h-5 text-[var(--admin-danger-text,#ef4444)]" />
            <p className="text-xs text-[var(--admin-text-muted)]">{HOME_EDITOR_TEXT.checkFailed}</p>
            {onRetryCheck && (
              <button
                type="button"
                onClick={onRetryCheck}
                className="home-editor-btn text-xs font-semibold px-3 py-1.5"
              >
                {HOME_EDITOR_TEXT.retryCheckBtn || "다시 점검"}
              </button>
            )}
          </div>
        ) : issues.length === 0 ? (
          <div className="p-6 text-center text-xs text-[var(--admin-text-main)] flex items-center justify-center gap-2">
            <CheckCircle className="w-4 h-4 text-[var(--admin-success-text,#10b981)]" />
            <span>{HOME_EDITOR_TEXT.issuesEmpty}</span>
          </div>
        ) : (
          issues.map((issue, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectIssue(issue.sectionId)}
              className="w-full text-left p-2.5 rounded border border-[var(--admin-card-border)] bg-[var(--admin-card-bg)] hover:bg-[var(--admin-hover-bg)] transition-colors"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-[var(--admin-text-main)]">
                  {HOME_EDITOR_TEXT.sectionNames[issue.sectionId] || issue.sectionId}
                </span>
                <span className="text-[11px] font-mono text-[var(--admin-text-muted)]">
                  {issue.code}
                </span>
              </div>
              <p className="text-xs text-[var(--admin-text-muted)]">{issue.message}</p>
            </button>
          ))
        )}
      </div>

      {issues.length > 0 && !checkFailed && isPresident && onPublishAnyway && (
        <div className="p-3 border-t border-[var(--admin-card-border)] flex items-center justify-between gap-2">
          <p className="text-[11px] text-[var(--admin-warning-text,#f59e0b)]">
            {HOME_EDITOR_TEXT.issuesWarning}
          </p>
          <button
            type="button"
            onClick={onPublishAnyway}
            className="home-editor-btn text-xs font-semibold"
          >
            {HOME_EDITOR_TEXT.publishAnywayBtn}
          </button>
        </div>
      )}
    </div>
  );
}
