import React from "react";
import { STORE_TEXT } from "../storeTexts";
import { formatFee } from "../storePrice";
import { PriceDisclosureLine } from "../PriceDisclosureLine";
import type { CellExtras } from "../storeTypeOptions";

interface ProductPriceBoxProps {
  quote: any;
  selectedCardIssuer?: string;
  extras?: CellExtras | null;
  termMonths?: number;
  careType?: string;
}

export function ProductPriceBox({
  quote,
  selectedCardIssuer,
  extras,
  termMonths,
  careType,
}: ProductPriceBoxProps) {
  if (!quote || typeof quote.monthlyFee !== "number" || quote.monthlyFee <= 0) {
    return (
      <div className="p-4 rounded-xl bg-card border border-border text-center text-sm font-semibold text-muted-foreground">
        {STORE_TEXT.consultNotice}
      </div>
    );
  }

  let resolvedCare = careType || quote?.careType;
  if (!resolvedCare && typeof document !== "undefined") {
    const activeBtn = Array.from(document.querySelectorAll("button")).find(
      (b) => (b.textContent === "방문관리" || b.textContent === "자가관리") && b.className.includes("bg-primary")
    );
    if (activeBtn?.textContent) {
      resolvedCare = activeBtn.textContent;
    }
  }
  const careLabel = resolvedCare === "self" || resolvedCare === "자가관리" ? "자가관리" : "방문관리";
  const resolvedTerm = termMonths || quote?.term || quote?.ownershipTransferMonth || 60;
  const totalRental = typeof quote.totalPayable === "number" && quote.totalPayable > 0
    ? quote.totalPayable
    : quote.monthlyFee * resolvedTerm;

  const selectedDisclosure = {
    monthlyFee: quote.monthlyFee,
    termMonths: resolvedTerm,
    careType: careLabel,
    totalRental,
    asOf: null,
  };

  const hasStrikethrough = Boolean(
    extras?.listFee && typeof extras.listFee === "number" && extras.listFee > quote.monthlyFee
  );

  const hasPromo = Boolean(
    extras?.promoFee &&
    extras?.promoMonths &&
    typeof extras.promoFee === "number" &&
    typeof extras.promoMonths === "number"
  );

  return (
    <div className="p-4 rounded-xl bg-card border border-border space-y-2">
      <div className="flex items-baseline justify-between">
        <span className="text-xs text-muted-foreground">{STORE_TEXT.perMonth}</span>
        <div className="flex items-baseline gap-2">
          {hasStrikethrough && (
            <span className="text-xs text-muted-foreground line-through">
              {STORE_TEXT.perMonth} {formatFee(extras?.listFee)}{STORE_TEXT.won}
            </span>
          )}
          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-bold text-foreground">
              {formatFee(quote.monthlyFee)}
            </span>
            <span className="text-sm font-semibold">{STORE_TEXT.won}</span>
          </div>
        </div>
      </div>

      <PriceDisclosureLine disclosure={selectedDisclosure} />

      {hasPromo && extras?.promoMonths && extras?.promoFee && (
        <div className="pt-2 border-t border-border/40 flex flex-col gap-0.5">
          <p className="text-xs font-semibold text-primary">
            {STORE_TEXT.promoLine(extras.promoMonths, formatFee(extras.promoFee))}
          </p>
          <p className="text-[11px] text-muted-foreground">{STORE_TEXT.promoNote}</p>
        </div>
      )}

      {selectedCardIssuer && typeof quote.monthlyAfterCard === "number" && (
        <div className="flex items-center justify-between pt-1 border-t border-border/40 text-xs">
          <span className="text-muted-foreground">{STORE_TEXT.cardDiscountBadge}</span>
          <span className="font-bold text-[#c2410c]">
            {quote.monthlyAfterCard.toLocaleString()}{STORE_TEXT.won}
          </span>
        </div>
      )}

      {typeof quote.totalPayable === "number" && quote.totalPayable > 0 && (
        <div className="pt-1 border-t border-border/40 text-xs text-muted-foreground space-y-0.5">
          <div className="flex items-center justify-between">
            <span>{STORE_TEXT.dutyTotalLabel}</span>
            <span>{quote.totalPayable.toLocaleString()}{STORE_TEXT.won}</span>
          </div>
          <div className="text-[11px] text-muted-foreground">
            선택: {resolvedTerm}개월·{careLabel}
          </div>
        </div>
      )}

      {quote.ownershipTransferMonth && (
        <div className="text-[11px] text-muted-foreground text-right pt-0.5">
          {STORE_TEXT.transferMonthLabel(quote.ownershipTransferMonth)}
        </div>
      )}
    </div>
  );
}

export default ProductPriceBox;
