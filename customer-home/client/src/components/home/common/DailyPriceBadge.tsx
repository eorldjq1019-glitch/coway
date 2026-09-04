import React from "react";
import { Droplet } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { computeRentalQuote } from "../../../../../shared/rentalQuote";
import type { PriceTable } from "../../../../../shared/pricing";

interface DailyPriceBadgeProps {
  monthlyFee: number;
  discountMonthlyFee?: number;
  priceTable?: PriceTable;
  className?: string;
}

export function DailyPriceBadge({
  monthlyFee,
  discountMonthlyFee,
  priceTable,
  className = "",
}: DailyPriceBadgeProps) {
  const { t } = useI18n();
  const calculatedFee = priceTable
    ? (computeRentalQuote({ priceTable, term: 60, careType: "self" })?.monthlyFee ?? monthlyFee)
    : monthlyFee;
  const targetFee = discountMonthlyFee !== undefined ? discountMonthlyFee : calculatedFee;
  const dailyPrice = Math.round(targetFee / 30);

  const label = t("product.dailyPriceBadge", { price: dailyPrice.toLocaleString() });

  return (
    <div
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-950/85 text-emerald-300 border border-emerald-500/40 shadow-sm ${className}`}
    >
      <Droplet size={11} className="text-emerald-400 fill-emerald-400/40 animate-pulse" />
      <span>{label}</span>
    </div>
  );
}
