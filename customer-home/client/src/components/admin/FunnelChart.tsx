import React from "react";
import { useI18n } from "@/lib/i18n/useI18n";
import { Filter, ArrowDown } from "lucide-react";

export interface FunnelStep {
  stage: string;
  name: string;
  count: number;
  conversionRate: number;
  dropoffRate: number;
}

export interface FunnelChartProps {
  data: FunnelStep[];
  title?: string;
  loading?: boolean;
}

export const FunnelChart: React.FC<FunnelChartProps> = ({
  data,
  title,
  loading,
}) => {
  const { t } = useI18n();

  if (loading) {
    return (
      <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 backdrop-blur-sm">
        <div className="h-4 w-32 animate-pulse rounded bg-slate-800" />
        <div className="space-y-2 pt-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-10 w-full animate-pulse rounded-xl bg-slate-800/60" />
          ))}
        </div>
      </div>
    );
  }

  const maxCount = Math.max(...data.map((d) => d.count), 1);

  const colors = [
    "from-blue-600 to-blue-500",
    "from-cyan-600 to-cyan-500",
    "from-violet-600 to-violet-500",
    "from-emerald-600 to-emerald-500",
    "from-amber-600 to-amber-500",
  ];

  return (
    <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 shadow-sm backdrop-blur-sm">
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-cyan-400" />
          <h3 className="text-sm font-bold text-slate-100">{title || t("reports.funnelTitle")}</h3>
        </div>
        <span className="text-xs text-slate-500">{t("reports.funnelSubtitle")}</span>
      </div>

      <div className="space-y-2.5 pt-1">
        {data.map((step, idx) => {
          const widthPercent = Math.max(8, Math.round((step.count / maxCount) * 100));
          const color = colors[idx % colors.length];

          return (
            <div key={step.stage} className="group relative">
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-300">{step.name}</span>
                <div className="flex items-center gap-3">
                  {idx > 0 && step.dropoffRate > 0 && (
                    <span className="flex items-center text-[11px] text-rose-400">
                      <ArrowDown className="mr-0.5 h-3 w-3" />
                      {step.dropoffRate}% {t("reports.dropoff")}
                    </span>
                  )}
                  <span className="font-bold text-slate-100">{step.count}{t("reports.cases")}</span>
                  <span className="w-10 text-right text-[11px] font-medium text-cyan-400">
                    {step.conversionRate}%
                  </span>
                </div>
              </div>

              <div className="h-3 w-full overflow-hidden rounded-full bg-slate-950/80 p-0.5 ring-1 ring-slate-800">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${color} transition-all duration-500`}
                  style={{ width: `${widthPercent}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
export default FunnelChart;
