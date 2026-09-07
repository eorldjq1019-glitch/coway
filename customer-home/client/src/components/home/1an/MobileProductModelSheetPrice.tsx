import React from "react";
import { formatMonthlyOrInquiry } from "@/lib/priceLabel";
import { useI18n } from "@/lib/i18n/useI18n";

interface MobileProductModelSheetPriceProps {
  fee?: number | null;
}

export function MobileProductModelSheetPrice({ fee }: MobileProductModelSheetPriceProps) {
  const { t } = useI18n();
  return (
    <div className="text-[11px] text-primary font-bold">
      {formatMonthlyOrInquiry(fee, t, { suffix: "~" })}
    </div>
  );
}
