import React from "react";
import { RefreshCw, AlertCircle, Building2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { Button } from "@/components/ui/button";
import {
  OpsRangePreset,
  getPresetRange,
  sanitizeOpsRange,
} from "./opsRange";

export interface BranchOption {
  id: string;
  name: string;
}

export interface OpsRangeBarProps {
  from: string;
  to: string;
  branchId?: string;
  branches?: BranchOption[];
  canSelectBranch?: boolean;
  onRangeChange: (from: string, to: string, notice?: string) => void;
  onBranchChange?: (branchId: string | undefined) => void;
  onRefresh?: () => void;
  isFetching?: boolean;
  notice?: string;
}

export const OpsRangeBar: React.FC<OpsRangeBarProps> = ({
  from,
  to,
  branchId,
  branches = [],
  canSelectBranch = false,
  onRangeChange,
  onBranchChange,
  onRefresh,
  isFetching = false,
  notice,
}) => {
  const { t } = useI18n();

  const presets: Array<{ key: OpsRangePreset; label: string }> = [
    { key: "today", label: t("opsDashboard.rangeToday") },
    { key: "yesterday", label: t("opsDashboard.rangeYesterday") },
    { key: "thisWeek", label: t("opsDashboard.rangeThisWeek") },
    { key: "thisMonth", label: t("opsDashboard.rangeThisMonth") },
    { key: "last30", label: t("opsDashboard.rangeLast30") },
  ];

  const activePreset = presets.find((p) => {
    const r = getPresetRange(p.key);
    return r.from === from && r.to === to;
  })?.key;

  const handlePresetClick = (preset: OpsRangePreset) => {
    const range = getPresetRange(preset);
    onRangeChange(range.from, range.to);
  };

  const handleFromChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (!val) return;
    const sanitized = sanitizeOpsRange(val, to);
    onRangeChange(sanitized.from, sanitized.to, sanitized.notice);
  };

  const handleToChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (!val) return;
    const sanitized = sanitizeOpsRange(from, val);
    onRangeChange(sanitized.from, sanitized.to, sanitized.notice);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-3">
        {/* Preset chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          {presets.map((p) => {
            const isActive = activePreset === p.key;
            return (
              <button
                key={p.key}
                type="button"
                onClick={() => handlePresetClick(p.key)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  isActive
                    ? "bg-[var(--admin-accent-glow)] text-[var(--admin-accent-text)] ring-1 ring-[var(--admin-accent-border)]"
                    : "text-[var(--admin-text-muted)] hover:bg-[var(--admin-card-border)] hover:text-[var(--admin-text-main)]"
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {/* Date Inputs & Branch & Refresh */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1 rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-bg)] px-2 py-1">
            <input
              type="date"
              aria-label="시작일"
              value={from}
              onChange={handleFromChange}
              className="bg-transparent text-xs text-[var(--admin-text-main)] outline-none"
            />
            <span className="text-[var(--admin-text-muted)]">~</span>
            <input
              type="date"
              aria-label="종료일"
              value={to}
              onChange={handleToChange}
              className="bg-transparent text-xs text-[var(--admin-text-main)] outline-none"
            />
          </div>

          {canSelectBranch && (
            <div className="flex items-center gap-1 rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-bg)] px-2 py-1">
              <Building2 className="h-3.5 w-3.5 text-[var(--admin-accent-text)]" />
              <select
                aria-label={t("opsDashboard.branchSelect")}
                value={branchId || ""}
                onChange={(e) => onBranchChange?.(e.target.value || undefined)}
                className="bg-transparent text-xs text-[var(--admin-text-main)] outline-none"
              >
                <option value="">{t("opsDashboard.allBranches")}</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {onRefresh && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRefresh}
              className="h-7 px-2 text-xs"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
            </Button>
          )}
        </div>
      </div>

      {notice && (
        <div className="flex items-center gap-1.5 px-1 text-xs text-[var(--admin-warning-text)]">
          <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />
          <span>{notice}</span>
        </div>
      )}
    </div>
  );
};
export default OpsRangeBar;
