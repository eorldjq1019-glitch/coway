import React from "react";
import { CheckCircle2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";

export interface AdminInboxFilterChipsProps {
  marketingOnly: boolean;
  onToggleMarketing: (marketingOnly: boolean) => void;
  count?: number;
}

export const AdminInboxFilterChips: React.FC<AdminInboxFilterChipsProps> = ({
  marketingOnly,
  onToggleMarketing,
  count,
}) => {
  const { t } = useI18n();

  return (
    <div className="flex items-center gap-2" role="group" aria-label={t("admin.filter.marketing")}>
      <button
        type="button"
        data-testid="filter-chip-all"
        onClick={() => onToggleMarketing(false)}
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
          !marketingOnly
            ? "bg-slate-700 text-white"
            : "bg-slate-800 text-slate-400 hover:bg-slate-700/60 hover:text-slate-200"
        }`}
        aria-pressed={!marketingOnly}
      >
        <span>{t("admin.filter.marketingAll")}</span>
      </button>

      <button
        type="button"
        data-testid="filter-chip-marketing"
        onClick={() => onToggleMarketing(true)}
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
          marketingOnly
            ? "bg-cyan-600 text-white shadow-xs"
            : "border border-slate-700 bg-slate-800/80 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300"
        }`}
        aria-pressed={marketingOnly}
      >
        <CheckCircle2 className="h-3.5 w-3.5" />
        <span>{t("admin.filter.marketing")}</span>
        {count !== undefined && (
          <span className="ml-1 rounded-full bg-cyan-900/60 px-1.5 py-0.5 text-[11px] text-cyan-200">
            {count}
          </span>
        )}
      </button>
    </div>
  );
};
