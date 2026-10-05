import React from "react";
import { ArrowUpRight, ArrowDownRight, Info } from "lucide-react";

export interface MetricCardProps {
  title: string;
  value: string | number;
  unit?: string;
  changeRate?: number;
  icon: React.ComponentType<{ className?: string }>;
  tooltip?: string;
  subtitle?: string;
  isWarning?: boolean;
  isAlert?: boolean;
  loading?: boolean;
  onClick?: () => void;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  unit,
  changeRate,
  icon: Icon,
  tooltip,
  subtitle,
  isWarning,
  isAlert,
  loading,
  onClick,
}) => {
  if (loading) {
    return (
      <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_60%,transparent)] p-4 shadow-sm backdrop-blur-sm">
        <div className="flex items-center justify-between">
          <div className="h-4 w-20 animate-pulse rounded bg-[var(--admin-card-border)]" />
          <div className="h-8 w-8 animate-pulse rounded-xl bg-[var(--admin-card-border)]" />
        </div>
        <div className="my-3">
          <div className="h-8 w-28 animate-pulse rounded bg-[var(--admin-card-border)]" />
        </div>
        <div className="h-3 w-16 animate-pulse rounded bg-[var(--admin-card-border)]" />
      </div>
    );
  }

  const borderClass = isAlert
    ? "border-[var(--admin-danger-border)] bg-[var(--admin-danger-soft)] ring-1 ring-[var(--admin-danger-border)]"
    : isWarning
    ? "border-[var(--admin-warning-border)] bg-[var(--admin-warning-soft)] ring-1 ring-[var(--admin-warning-border)]"
    // 카드 색은 관리자 테마 변수를 따른다.
    : "admin-metric-card";

  const iconBg = isAlert
    ? "bg-[var(--admin-danger-soft)] text-[var(--admin-danger-text)]"
    : isWarning
    ? "bg-[var(--admin-warning-soft)] text-[var(--admin-warning-text)]"
    : "bg-[var(--admin-accent-glow)] text-[var(--admin-accent-text)]";

  return (
    <div
      onClick={onClick}
      className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-4 shadow-sm backdrop-blur-sm transition-all duration-200 ${borderClass} ${
        onClick ? "cursor-pointer" : ""
      }`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-medium text-[var(--admin-text-muted)]">{title}</span>
          {tooltip && (
            <div className="group/tip relative flex items-center">
              <Info className="h-3 w-3 text-[var(--admin-text-muted)]" />
              <div className="pointer-events-none absolute bottom-full left-1/2 mb-1.5 hidden -translate-x-1/2 rounded bg-[var(--admin-card)] px-2 py-1 text-[11px] text-[var(--admin-text-muted)] shadow-md ring-1 ring-[var(--admin-card-border)] group-hover/tip:block whitespace-nowrap z-30">
                {tooltip}
              </div>
            </div>
          )}
        </div>
        <div className={`flex h-8 w-8 items-center justify-center rounded-xl ${iconBg}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>

      <div className="my-2 flex items-baseline gap-1">
        <span className={`text-2xl font-bold tracking-tight ${isAlert ? "text-[var(--admin-danger-text)]" : isWarning ? "text-[var(--admin-warning-text)]" : "text-[var(--admin-text-main)]"}`}>
          {value}
        </span>
        {unit && <span className="text-xs font-normal text-[var(--admin-text-muted)]">{unit}</span>}
      </div>

      <div className="flex items-center justify-between text-[11px]">
        {subtitle && <span className="text-[var(--admin-text-muted)]">{subtitle}</span>}
        {changeRate !== undefined && (
          <div
            className={`flex items-center gap-0.5 font-medium ${
              changeRate > 0
                ? "text-[var(--admin-success-text)]"
                : changeRate < 0
                ? "text-[var(--admin-danger-text)]"
                : "text-[var(--admin-text-muted)]"
            }`}
          >
            {changeRate > 0 ? (
              <ArrowUpRight className="h-3 w-3" />
            ) : changeRate < 0 ? (
              <ArrowDownRight className="h-3 w-3" />
            ) : null}
            <span>{changeRate > 0 ? `+${changeRate}%` : `${changeRate}%`}</span>
          </div>
        )}
      </div>
    </div>
  );
};
export default MetricCard;
