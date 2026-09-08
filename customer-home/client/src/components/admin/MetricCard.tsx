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
      <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 shadow-sm backdrop-blur-sm">
        <div className="flex items-center justify-between">
          <div className="h-4 w-20 animate-pulse rounded bg-slate-800" />
          <div className="h-8 w-8 animate-pulse rounded-xl bg-slate-800" />
        </div>
        <div className="my-3">
          <div className="h-8 w-28 animate-pulse rounded bg-slate-800" />
        </div>
        <div className="h-3 w-16 animate-pulse rounded bg-slate-800" />
      </div>
    );
  }

  const borderClass = isAlert
    ? "border-rose-500/50 bg-rose-950/20 shadow-rose-950/30 ring-1 ring-rose-500/30"
    : isWarning
    ? "border-amber-500/50 bg-amber-950/20 shadow-amber-950/30 ring-1 ring-amber-500/30"
    // 카드 색은 관리자 테마 변수를 따른다. 예전에는 다크 색이 고정이라
    // 라이트 화면에서 카드만 어둡게 떠 보였다.
    : "admin-metric-card";

  const iconBg = isAlert
    ? "bg-rose-500/20 text-rose-400"
    : isWarning
    ? "bg-amber-500/20 text-amber-400"
    : "bg-cyan-500/10 text-cyan-400";

  return (
    <div
      onClick={onClick}
      className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-4 shadow-sm backdrop-blur-sm transition-all duration-200 ${borderClass} ${
        onClick ? "cursor-pointer" : ""
      }`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-medium text-[color:var(--admin-text-muted,#5b6b60)]">{title}</span>
          {tooltip && (
            <div className="group/tip relative flex items-center">
              <Info className="h-3 w-3 text-slate-500" />
              <div className="pointer-events-none absolute bottom-full left-1/2 mb-1.5 hidden -translate-x-1/2 rounded bg-slate-950 px-2 py-1 text-[11px] text-slate-300 shadow-md ring-1 ring-slate-800 group-hover/tip:block whitespace-nowrap z-30">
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
        <span className={`text-2xl font-bold tracking-tight ${isAlert ? "text-rose-500" : isWarning ? "text-amber-600" : "text-[color:var(--admin-text-main,#1c2a22)]"}`}>
          {value}
        </span>
        {unit && <span className="text-xs font-normal text-[color:var(--admin-text-muted,#5b6b60)]">{unit}</span>}
      </div>

      <div className="flex items-center justify-between text-[11px]">
        {subtitle && <span className="text-slate-500">{subtitle}</span>}
        {changeRate !== undefined && (
          <div
            className={`flex items-center gap-0.5 font-medium ${
              changeRate > 0
                ? "text-emerald-400"
                : changeRate < 0
                ? "text-rose-400"
                : "text-slate-500"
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
