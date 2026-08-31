import React from "react";
import { Droplet } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";

interface DailyPriceBadgeProps {
  monthlyFee: number;
  discountMonthlyFee?: number;
  className?: string;
}

/**
 * [D3 논문 기반 가격 프레이밍 뱃지 & 글로벌 i18n]
 * Kahneman & Tversky (Prospect Theory, 1979)
 * - 월 3~4만원대 심리적 장벽을 "500ml 생수 한 병 값(1일 약 990원 💧)"으로 전환
 */
export function DailyPriceBadge({
  monthlyFee,
  discountMonthlyFee,
  className = "",
}: DailyPriceBadgeProps) {
  const { lang } = useI18n();
  const targetFee = discountMonthlyFee !== undefined ? discountMonthlyFee : monthlyFee;
  const dailyPrice = Math.round(targetFee / 30);

  const label =
    lang === "EN"
      ? `1 Bottle of Water: ~${dailyPrice.toLocaleString()} KRW/day`
      : lang === "ZH"
      ? `1瓶水价格: 1天约 ${dailyPrice.toLocaleString()}韩元`
      : lang === "VI"
      ? `1 Chai Nước: ~${dailyPrice.toLocaleString()} KRW/ngày`
      : `생수 1병 값: 1일 약 ${dailyPrice.toLocaleString()}원`;

  return (
    <div
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950/85 text-emerald-300 border border-emerald-500/40 shadow-sm ${className}`}
    >
      <Droplet size={11} className="text-emerald-400 fill-emerald-400/40 animate-pulse" />
      <span>{label}</span>
    </div>
  );
}
