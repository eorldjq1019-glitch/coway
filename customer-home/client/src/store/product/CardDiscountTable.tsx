import React, { useState, useMemo } from "react";
import { STORE_TEXT } from "../storeTexts";
import {
  buildCardDiscountView,
  formatSpendWan,
  formatDiscountWon,
} from "./cardDiscountView";

export interface CardDiscountTableProps {
  cards?: any[];
  collapsible?: boolean;
  defaultExpanded?: boolean;
}

export function CardDiscountTable({
  cards,
  collapsible = false,
  defaultExpanded,
}: CardDiscountTableProps) {
  const view = useMemo(() => buildCardDiscountView(cards), [cards]);
  const [isExpanded, setIsExpanded] = useState<boolean>(
    defaultExpanded ?? !collapsible
  );

  return (
    <div className="w-full">
      {/* 요약 한 줄 (제품 상세는 접힘 토글 포함) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 bg-muted/20 border border-border rounded-lg">
        <p className="text-xs sm:text-sm font-bold text-foreground">
          {STORE_TEXT.cardSummary(view.cardCount, view.maxDiscount)}
        </p>
        {collapsible && (
          <button
            type="button"
            aria-expanded={isExpanded}
            onClick={() => setIsExpanded((prev) => !prev)}
            className="flex items-center gap-1 text-xs font-semibold text-primary hover:underline min-h-[44px] px-2 self-end sm:self-auto focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span>
              {isExpanded
                ? STORE_TEXT.cardToggleCollapse
                : STORE_TEXT.cardToggleExpand}
            </span>
          </button>
        )}
      </div>

      {/* 촘촘한 표 본문 */}
      {(!collapsible || isExpanded) && (
        <>
          {view.rows.length === 0 ? (
            <p className="text-xs text-muted-foreground py-4 text-center">
              {STORE_TEXT.cardEmpty}
            </p>
          ) : (
            <div className="divide-y divide-border border border-border rounded-lg overflow-hidden bg-card mt-3">
              {view.rows.map((row) => (
                <div
                  key={row.issuer}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 min-h-[44px] hover:bg-muted/10 transition-colors"
                >
                  <span className="text-xs sm:text-sm font-semibold text-foreground shrink-0">
                    {row.issuer}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {row.tiers.map((t, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-muted/40 border border-border/50 text-xs text-muted-foreground whitespace-nowrap"
                      >
                        <span>{formatSpendWan(t.minSpend)}</span>
                        <strong className="font-bold text-[#c2410c] dark:text-[#ea580c]">
                          {formatDiscountWon(t.discount)}
                        </strong>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 표 아래 작은 각주 */}
          <p className="text-[11px] text-muted-foreground mt-2 px-1">
            {STORE_TEXT.cardFootnote}
          </p>
        </>
      )}
    </div>
  );
}

export default CardDiscountTable;
