import React from "react";
import { HOME_EDITOR_TEXT } from "./homeEditorTexts";
import { RotateCcw, X, Loader2 } from "lucide-react";

export interface HistoryItem {
  id: string;
  createdBy: string;
  createdAt: Date | string;
  note: string | null;
  kind: "publish" | "rollback";
}

export interface HistoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  history: HistoryItem[];
  onRollback: (revisionId: string) => void;
  isPresident: boolean;
  isRollbacking?: boolean;
}

function formatDate(val: Date | string): string {
  try {
    const d = typeof val === "string" ? new Date(val) : val;
    return d.toISOString().replace("T", " ").slice(0, 16);
  } catch {
    return String(val);
  }
}

export function HistoryDrawer({
  isOpen,
  onClose,
  history,
  onRollback,
  isPresident,
  isRollbacking = false,
}: HistoryDrawerProps) {
  if (!isOpen) return null;

  return (
    <div className="home-editor-drawer-overlay" onClick={onClose}>
      <div
        className="home-editor-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={HOME_EDITOR_TEXT.historyTitle}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 border-b border-[var(--admin-card-border)]">
          <h2 className="text-sm font-bold text-[var(--admin-text-main)]">
            {HOME_EDITOR_TEXT.historyTitle}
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

        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
          {history.length === 0 ? (
            <div className="p-8 text-center text-xs text-[var(--admin-text-muted)]">
              {HOME_EDITOR_TEXT.historyEmpty}
            </div>
          ) : (
            history.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded border border-[var(--admin-card-border)] bg-[var(--admin-card-bg)] flex flex-col gap-2"
              >
                <div className="flex items-center justify-between">
                  <span className="home-editor-badge text-[11px]">
                    {item.kind === "rollback"
                      ? HOME_EDITOR_TEXT.kindRollback
                      : HOME_EDITOR_TEXT.kindPublish}
                  </span>
                  <span className="text-[11px] text-[var(--admin-text-muted)]">
                    {formatDate(item.createdAt)}
                  </span>
                </div>

                <div className="text-xs text-[var(--admin-text-main)]">
                  <span className="text-[var(--admin-text-muted)]">
                    {HOME_EDITOR_TEXT.author}:{" "}
                  </span>
                  <span>{item.createdBy}</span>
                </div>

                {item.note && (
                  <p className="text-xs text-[var(--admin-text-muted)] italic">
                    "{item.note}"
                  </p>
                )}

                {isPresident && (
                  <button
                    type="button"
                    disabled={isRollbacking}
                    onClick={() => {
                      if (window.confirm(HOME_EDITOR_TEXT.rollbackConfirmMsg)) {
                        onRollback(item.id);
                      }
                    }}
                    className="home-editor-btn mt-1 text-xs w-full gap-1.5 justify-center font-medium"
                  >
                    {isRollbacking ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--admin-text-main)]" />
                    ) : (
                      <RotateCcw className="w-3.5 h-3.5 text-[var(--admin-text-main)]" />
                    )}
                    <span className="text-xs text-[var(--admin-text-main)]">
                      {HOME_EDITOR_TEXT.rollbackBtn}
                    </span>
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
