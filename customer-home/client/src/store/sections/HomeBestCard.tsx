import React, { useState } from "react";
import { Link } from "wouter";
import { useStoreUi } from "../StoreUiContext";
import { formatFee } from "../storePrice";
import { PriceDisclosureLine } from "../PriceDisclosureLine";
import { formatTermCare, BestCardModel } from "./homeTopLogic";
import { HOME_TOP_TEXT } from "./homeTopTexts";

interface HomeBestCardProps {
  item: BestCardModel;
}

export function HomeBestCard({ item }: HomeBestCardProps) {
  const { openConsult } = useStoreUi();
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);
  const hasThumb = Boolean(item.thumb && !imgError);

  const hasListDiscount =
    typeof item.listFee === "number" &&
    item.listFee > item.monthlyFee &&
    item.listFee > 0;

  const conditionText = formatTermCare(item.term, item.careType);
  const monthlyFormatted = formatFee(item.monthlyFee);
  const listFormatted = formatFee(item.listFee);
  const promoFormatted = item.promo ? formatFee(item.promo.fee) : null;

  let totalRental = item.monthlyFee * item.term;
  if (item.promo) {
    const pm = Math.min(item.promo.months, item.term);
    totalRental = item.promo.fee * pm + item.monthlyFee * (item.term - pm);
  }
  const disclosure = {
    monthlyFee: item.monthlyFee,
    termMonths: item.term,
    careType: item.careType,
    totalRental,
    asOf: null,
  };

  const handleApply = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    openConsult({
      intent: "apply",
      items: [{ productId: item.id, term: item.term, careType: item.careType }],
      productName: item.name,
      monthlyTotal: item.monthlyFee,
    });
  };

  const handleConsult = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    openConsult({
      intent: "consult",
      items: [{ productId: item.id, term: item.term, careType: item.careType }],
      productName: item.name,
      monthlyTotal: item.monthlyFee,
    });
  };

  return (
    <article className="flex flex-col bg-card border border-border rounded-xl p-4 md:p-5 shadow-sm hover:border-primary/50 transition-colors">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-foreground text-background font-black text-xs">
              {item.rank}
            </span>
            <span className="text-xs text-muted-foreground font-mono truncate">
              {item.model}
            </span>
          </div>

          <Link
            href={`/product/${item.id}`}
            className="text-base md:text-lg font-bold text-foreground hover:text-primary transition-colors line-clamp-1 block"
          >
            {item.name}
          </Link>

          <div className="mt-2.5 flex flex-col gap-0.5">
            {hasListDiscount && listFormatted && (
              <p className="text-xs text-muted-foreground line-through font-medium">
                {HOME_TOP_TEXT.perMonthPrefix}
                {listFormatted}
                {HOME_TOP_TEXT.wonSuffix}
              </p>
            )}

            {monthlyFormatted && (
              <div className="flex items-baseline gap-1">
                <span className="text-xs font-bold text-muted-foreground">
                  {HOME_TOP_TEXT.perMonthPrefix}
                </span>
                <span className="text-lg md:text-xl font-black text-foreground">
                  {monthlyFormatted}
                </span>
                <span className="text-xs font-bold text-foreground">
                  {HOME_TOP_TEXT.wonSuffix}
                </span>
                <span className="text-xs text-muted-foreground ml-1.5 font-medium">
                  {HOME_TOP_TEXT.conditionWrap(conditionText)}
                </span>
              </div>
            )}

            <PriceDisclosureLine disclosure={disclosure} />

            {item.promo && promoFormatted && (
              <div className="mt-1">
                <span className="inline-block px-2 py-0.5 text-xs font-bold rounded bg-primary/10 text-primary">
                  {HOME_TOP_TEXT.promoBadge(item.promo.months, promoFormatted)}
                </span>
              </div>
            )}
          </div>
        </div>

        <Link
          href={`/product/${item.id}`}
          className={`w-24 h-24 md:w-28 md:h-28 aspect-square rounded-lg bg-muted/40 border border-border/60 overflow-hidden shrink-0 flex items-center justify-center relative group ${hasThumb && !imgLoaded ? "hd2-shimmer" : ""}`}
        >
          {hasThumb ? (
            <img
              src={item.thumb}
              alt={item.name}
              width={112}
              height={112}
              loading="lazy"
              decoding="async"
              onLoad={() => setImgLoaded(true)}
              onError={() => setImgError(true)}
              className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ${imgLoaded ? "opacity-100" : "opacity-0"}`}
            />
          ) : (
            <span role="img" aria-label={item.name} className="text-xs font-semibold text-muted-foreground flex items-center justify-center w-full h-full bg-muted/30">
              {item.name.slice(0, 2)}
            </span>
          )}
        </Link>
      </div>

      <div className="flex items-center justify-end gap-3 mt-4 pt-3 border-t border-border/60">
        <button
          type="button"
          onClick={handleConsult}
          className="text-xs font-semibold text-muted-foreground hover:text-foreground px-2 py-1 transition-colors min-h-[44px] flex items-center"
        >
          {HOME_TOP_TEXT.consult}
        </button>
        <button
          type="button"
          onClick={handleApply}
          className="h-11 px-5 rounded-lg bg-primary text-primary-foreground font-semibold text-xs hover:opacity-90 active:scale-[0.99] transition-all flex items-center justify-center shadow-sm min-h-[44px]"
        >
          {HOME_TOP_TEXT.rentalApply}
        </button>
      </div>
    </article>
  );
}

export default HomeBestCard;
