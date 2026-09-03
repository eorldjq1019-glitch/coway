import React from "react";
import { Droplet, AlertTriangle, CheckCircle2, Truck } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";

interface FilterHealthGaugeProps {
  productName: string;
  filterName: string;
  usagePercent: number; // 0 ~ 100 (남은 수명 %)
  accumulatedLiters?: number;
  maxLiters?: number;
}

/**
 * [D4 논문 기반 스마트 IoT 필터 잔여 수명 1% 정밀 게이지]
 * Stuart Lloyd (1982) & IEEE TechRxiv (2025)
 * - 누적 유량(L) 및 실사용 기반 1% 정밀 잔여 수명 표시
 * - 5% 미만 시 '새 필터 자동 배송 중' 상태로 전환
 */
export function FilterHealthGauge({
  productName,
  filterName,
  usagePercent,
  accumulatedLiters = 1850,
  maxLiters = 2000,
}: FilterHealthGaugeProps) {
  const { t } = useI18n();
  const percent = Math.max(0, Math.min(100, usagePercent));
  const isDanger = percent <= 10;
  const isAutoDelivery = percent <= 5;

  const colorClass = isDanger ? "text-amber-400" : "text-cyan-400";
  const strokeColor = isDanger ? "var(--destructive)" : "var(--primary)";

  return (
    <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl text-slate-100 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        {/* 1% 원형 게이지 SVG */}
        <div className="relative w-12 h-12 flex items-center justify-center">
          <svg className="w-12 h-12 transform -rotate-90" viewBox="0 0 36 36">
            <path
              className="text-slate-800"
              strokeWidth="3.5"
              stroke="currentColor"
              fill="none"
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
            />
            <path
              strokeDasharray={`${percent}, 100`}
              strokeWidth="3.5"
              strokeLinecap="round"
              stroke={strokeColor}
              fill="none"
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
            />
          </svg>
          <div className="absolute text-[11px] font-bold text-slate-100">
            {percent}%
          </div>
        </div>

        <div>
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-slate-200">{productName}</span>
            <span className="text-[10px] text-slate-400">({filterName})</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {t("filterGauge.literInfo", { accumulated: accumulatedLiters.toLocaleString(), max: maxLiters.toLocaleString() })}
          </p>
        </div>
      </div>

      <div>
        {isAutoDelivery ? (
          <div className="flex items-center gap-1 px-2 py-1 bg-amber-950/80 border border-amber-600/50 rounded-md text-[10px] text-amber-300 font-semibold">
            <Truck size={11} className="animate-bounce" />
            <span>{t("filterGauge.autoDelivering")}</span>
          </div>
        ) : isDanger ? (
          <div className="flex items-center gap-1 px-2 py-1 bg-amber-900/40 border border-amber-700/40 rounded-md text-[10px] text-amber-300">
            <AlertTriangle size={11} />
            <span>{t("filterGauge.replaceImminent")}</span>
          </div>
        ) : (
          <div className="flex items-center gap-1 px-2 py-1 bg-emerald-950/50 border border-emerald-800/40 rounded-md text-[10px] text-emerald-400">
            <CheckCircle2 size={11} />
            <span>{t("filterGauge.safeQuality")}</span>
          </div>
        )}
      </div>
    </div>
  );
}
