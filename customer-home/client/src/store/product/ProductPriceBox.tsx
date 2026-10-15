import React from "react";
import { STORE_TEXT } from "../storeTexts";
import { formatFee } from "../storePrice";

interface ProductPriceBoxProps {
  quote: any;
  selectedCardIssuer?: string;
}

export function ProductPriceBox({ quote, selectedCardIssuer }: ProductPriceBoxProps) {
  if (!quote || typeof quote.monthlyFee !== "number" || quote.monthlyFee <= 0) {
    return (
      <div className="p-4 rounded-xl bg-card border border-border text-center text-sm font-semibold text-muted-foreground">
        {STORE_TEXT.consultNotice}
      </div>
    );
  }

  return (
    <div className="p-4 rounded-xl bg-card border border-border space-y-2">
      <div className="flex items-baseline justify-between">
        <span className="text-xs text-muted-foreground">{STORE_TEXT.perMonth}</span>
        <div className="flex items-baseline gap-1">
          <span className="text-2xl font-bold text-foreground">
            {formatFee(quote.monthlyFee)}
          </span>
          <span className="text-sm font-semibold">{STORE_TEXT.won}</span>
        </div>
      </div>

      {selectedCardIssuer && typeof quote.monthlyAfterCard === "number" && (
        <div className="flex items-center justify-between pt-1 border-t border-border/40 text-xs">
          <span className="text-muted-foreground">{STORE_TEXT.cardDiscountBadge}</span>
          <span className="font-bold text-[#c2410c]">
            {quote.monthlyAfterCard.toLocaleString()}{STORE_TEXT.won}
          </span>
        </div>
      )}

      {typeof quote.totalPayable === "number" && quote.totalPayable > 0 && (
        <div className="flex items-center justify-between text-xs text-muted-foreground pt-1 border-t border-border/40">
          <span>{STORE_TEXT.dutyTotalLabel}</span>
          <span>{quote.totalPayable.toLocaleString()}{STORE_TEXT.won}</span>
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
