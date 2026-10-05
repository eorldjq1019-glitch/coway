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
      <div className="space-y-3 rounded-2xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_60%,transparent)] p-5 backdrop-blur-sm">
        <div className="h-4 w-32 animate-pulse rounded bg-[var(--admin-card-border)]" />
        <div className="space-y-2 pt-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-10 w-full animate-pulse rounded-xl bg-[color-mix(in_srgb,var(--admin-card)_60%,transparent)]" />
          ))}
        </div>
      </div>
    );
  }

  const maxCount = Math.max(...data.map((d) => d.count), 1);
  const opacities = [1, 0.85, 0.7, 0.55, 0.4];

  return (
    <div className="space-y-4 rounded-2xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_60%,transparent)] p-5 shadow-sm backdrop-blur-sm">
      <div className="flex items-center justify-between border-b border-[var(--admin-card-border)] pb-3">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-[var(--admin-accent-text)]" />
          <h3 className="text-sm font-bold text-[var(--admin-text-main)]">{title || t("reports.funnelTitle")}</h3>
        </div>
        <span className="text-xs text-[var(--admin-text-muted)]">{t("reports.funnelSubtitle")}</span>
      </div>

      <div className="space-y-2.5 pt-1">
        {data.map((step, idx) => {
          const widthPercent = Math.max(8, Math.round((step.count / maxCount) * 100));
          const stepOpacity = opacities[idx % opacities.length];

          return (
            <div key={step.stage} className="group relative">
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--admin-text-main)]">{step.name}</span>
                <div className="flex items-center gap-3">
                  {idx > 0 && step.dropoffRate > 0 && (
                    <span className="flex items-center text-[11px] text-[var(--admin-danger-text)]">
                      <ArrowDown className="mr-0.5 h-3 w-3" />
                      {step.dropoffRate}% {t("reports.dropoff")}
                    </span>
                  )}
                  <span className="font-bold text-[var(--admin-text-main)]">{step.count}{t("reports.cases")}</span>
                  <span className="w-10 text-right text-[11px] font-medium text-[var(--admin-accent-text)]">
                    {step.conversionRate}%
                  </span>
                </div>
              </div>

              <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--admin-bg)] p-0.5 ring-1 ring-[var(--admin-card-border)]">
                <div
                  className="h-full rounded-full bg-[var(--admin-accent)] transition-all duration-500"
                  style={{ width: `${widthPercent}%`, opacity: stepOpacity }}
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
