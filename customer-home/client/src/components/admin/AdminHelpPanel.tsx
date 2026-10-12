import React from "react";
import { HELP_UI } from "@/lib/adminHelp/screens";
import { filterByRole } from "@/lib/adminHelp/helpLogic";
import type { ActionHelp, Role, ScreenHelp } from "@/lib/adminHelp/types";

interface AdminHelpPanelProps {
  data: ScreenHelp | ActionHelp;
  userRole?: Role | string | null;
  onClose?: () => void;
}

function isScreenHelp(data: ScreenHelp | ActionHelp): data is ScreenHelp {
  return "tasks" in data;
}

export function AdminHelpPanel({
  data,
  userRole,
  onClose,
}: AdminHelpPanelProps) {
  if (isScreenHelp(data)) {
    const visibleTasks = filterByRole(data.tasks, userRole);
    const visibleCautions = filterByRole(data.cautions, userRole);

    return (
      <div
        className="max-h-[70vh] overflow-y-auto space-y-3 p-1 text-[13px] leading-relaxed"
        tabIndex={-1}
        style={{ color: "var(--admin-text-main)" }}
      >
        <div className="flex items-start justify-between gap-2 border-b pb-2" style={{ borderColor: "var(--admin-card-border)" }}>
          <h3 className="font-bold text-[14px]" style={{ color: "var(--admin-text-main)" }}>
            {data.summary}
          </h3>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="text-[11px] px-2 py-1 rounded"
              style={{
                color: "var(--admin-text-muted)",
                border: "1px solid var(--admin-card-border)",
              }}
              aria-label={HELP_UI.close}
            >
              {HELP_UI.close}
            </button>
          )}
        </div>

        {visibleTasks.length > 0 && (
          <div className="space-y-1">
            <h4 className="font-semibold text-[12px]" style={{ color: "var(--admin-accent-text)" }}>
              {HELP_UI.tasksTitle}
            </h4>
            <ul className="list-disc list-inside space-y-1 pl-1">
              {visibleTasks.map((t, idx) => (
                <li key={idx} style={{ color: "var(--admin-text-main)" }}>
                  {t.text}
                </li>
              ))}
            </ul>
          </div>
        )}

        {visibleCautions.length > 0 && (
          <div className="space-y-1 pt-1 border-t" style={{ borderColor: "var(--admin-card-border)" }}>
            <h4 className="font-semibold text-[12px]" style={{ color: "var(--admin-danger-text)" }}>
              {HELP_UI.cautionsTitle}
            </h4>
            <ul className="list-disc list-inside space-y-1 pl-1">
              {visibleCautions.map((c, idx) => (
                <li key={idx} style={{ color: "var(--admin-danger-text)" }}>
                  {c.text}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  // ActionHelp
  return (
    <div
      className="max-h-[70vh] overflow-y-auto space-y-3 p-1 text-[13px] leading-relaxed"
      tabIndex={-1}
      style={{ color: "var(--admin-text-main)" }}
    >
      <div className="flex items-start justify-between gap-2 border-b pb-2" style={{ borderColor: "var(--admin-card-border)" }}>
        <h3 className="font-bold text-[14px]" style={{ color: "var(--admin-text-main)" }}>
          {data.title}
        </h3>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="text-[11px] px-2 py-1 rounded"
            style={{
              color: "var(--admin-text-muted)",
              border: "1px solid var(--admin-card-border)",
            }}
            aria-label={HELP_UI.close}
          >
            {HELP_UI.close}
          </button>
        )}
      </div>

      <div className="space-y-1">
        <p style={{ color: "var(--admin-text-main)" }}>
          <span className="font-semibold" style={{ color: "var(--admin-accent-text)" }}>
            {HELP_UI.actionResult}:{" "}
          </span>
          {data.result}
        </p>

        <p className="text-[12px]" style={{ color: data.reversible ? "var(--admin-text-muted)" : "var(--admin-danger-text)" }}>
          {data.reversible ? HELP_UI.actionReversible : HELP_UI.actionIrreversible}
        </p>

        {data.who && (
          <p className="text-[12px]" style={{ color: "var(--admin-text-muted)" }}>
            <span className="font-semibold">{HELP_UI.whoCanUse}: </span>
            {data.who}
          </p>
        )}

        {data.disabledReason && (
          <p className="text-[12px] pt-1" style={{ color: "var(--admin-warning-text)" }}>
            <span className="font-semibold">{HELP_UI.disabled}: </span>
            {data.disabledReason}
          </p>
        )}
      </div>
    </div>
  );
}
