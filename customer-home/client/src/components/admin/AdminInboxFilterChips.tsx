import React from "react";
import { CheckCircle2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";

export const SOURCE_OPTIONS = [
  "promo",
  "agent",
  "home_form",
  "home_tour",
  "meta_sheet",
  "kakao_sheet",
] as const;

export type LeadSource = (typeof SOURCE_OPTIONS)[number] | string;

export interface AdminInboxFilterChipsProps {
  marketingOnly: boolean;
  onToggleMarketing: (marketingOnly: boolean) => void;
  count?: number;
  source?: LeadSource;
  onSourceChange?: (source: LeadSource | undefined) => void;
  onSelectSource?: (source: LeadSource | undefined) => void;
}

export const AdminInboxFilterChips: React.FC<AdminInboxFilterChipsProps> = ({
  marketingOnly,
  onToggleMarketing,
  count,
  source,
  onSourceChange,
  onSelectSource,
}) => {
  const { t } = useI18n();

  const handleSourceClick = (opt: string) => {
    const next = source === opt ? undefined : opt;
    onSourceChange?.(next);
    onSelectSource?.(next);
  };

  return (
    <div className="flex flex-wrap items-center gap-3" role="group" aria-label={t("admin.filter.marketing")}>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          data-testid="filter-chip-all"
          onClick={() => onToggleMarketing(false)}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
            !marketingOnly
              ? "bg-[var(--admin-card-border)] text-[var(--admin-text-main)]"
              : "bg-[var(--admin-card)] text-[var(--admin-text-muted)] hover:bg-[var(--admin-card-border)] hover:text-[var(--admin-text-main)]"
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
              ? "bg-[var(--admin-accent)] text-[var(--admin-on-accent)] shadow-xs"
              : "border border-[var(--admin-card-border)] bg-[var(--admin-card)] text-[var(--admin-text-muted)] hover:border-[var(--admin-accent)] hover:text-[var(--admin-accent-text)]"
          }`}
          aria-pressed={marketingOnly}
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>{t("admin.filter.marketing")}</span>
          {count !== undefined && (
            <span className="ml-1 rounded-full bg-[var(--admin-accent-glow)] px-1.5 py-0.5 text-[11px] text-[var(--admin-accent-text)]">
              {count}
            </span>
          )}
        </button>
      </div>

      <div className="h-4 w-px bg-[var(--admin-card-border)]" />

      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="출처 필터">
        {SOURCE_OPTIONS.map((opt) => {
          const isSelected = source === opt;
          return (
            <button
              key={opt}
              type="button"
              data-testid={`filter-chip-source-${opt}`}
              onClick={() => handleSourceClick(opt)}
              className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                isSelected
                  ? "bg-[var(--admin-accent)] text-[var(--admin-on-accent)] shadow-xs"
                  : "border border-[var(--admin-card-border)] bg-[var(--admin-card)] text-[var(--admin-text-muted)] hover:border-[var(--admin-accent)] hover:text-[var(--admin-accent-text)]"
              }`}
              aria-pressed={isSelected}
            >
              <span>{t(`inbox.source.${opt}` as any)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
