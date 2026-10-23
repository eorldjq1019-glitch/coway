import React from "react";
import { Link } from "wouter";
import { storeCardBest, promotionBadges, availableTerms } from "./storePrice";
import { getPriceDisclosure } from "@shared/priceDisclosure";
import { PriceDisclosureLine } from "./PriceDisclosureLine";
import { STORE_TEXT } from "./storeTexts";
import { cardThumb } from "./storeTypeOptions";
import { displayModel } from "@shared/displayModel";
import type { GlobalPricingRules } from "@shared/pricing";

interface StoreProductCardProps {
  product: any;
  rules?: GlobalPricingRules | null;
}

export function StoreProductCard({ product, rules }: StoreProductCardProps) {
  if (!product) return null;

  const thumbUrl = cardThumb(product);
  const disclosure = getPriceDisclosure(product?.priceTable, { fallbackAsOf: product?.updatedAt });
  const minMonthly = disclosure ? disclosure.monthlyFee : null;

  const terms = availableTerms(product?.priceTable);
  const maxTerm = terms.length > 0 ? terms[terms.length - 1] : 60;
  const badges = promotionBadges(product?.promotions, { term: maxTerm, channel: "general" });
  const cardBest = storeCardBest(product, rules);

  return (
    <Link
      href={`/product/${product.id}`}
      className="group block bg-card border border-border rounded-lg overflow-hidden hover:border-primary/60 transition-colors shadow-sm"
    >
      <div className="relative aspect-square w-full bg-muted/30 overflow-hidden border-b border-border/60 flex items-center justify-center">
        {thumbUrl ? (
          <img
            src={thumbUrl}
            alt={product.name}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-12 h-12 rounded border border-border/80 flex items-center justify-center text-xs text-muted-foreground">
            {STORE_TEXT.brandName}
          </div>
        )}
      </div>

      <div className="p-3.5 flex flex-col gap-1.5">
        <p className="text-xs text-muted-foreground font-mono truncate">
          {displayModel(product.modelCode || product.model || "")}
        </p>

        <h3 className="text-sm font-semibold text-foreground line-clamp-1 group-hover:text-primary transition-colors">
          {product.name}
        </h3>

        <div className="pt-1">
          {minMonthly !== null ? (
            <div className="flex flex-col gap-0.5">
              <div className="flex items-baseline gap-1">
                <span className="text-xs text-muted-foreground">{STORE_TEXT.perMonth}</span>
                <span className="text-base font-bold text-foreground">
                  {minMonthly.toLocaleString()}
                </span>
                <span className="text-xs text-foreground">{STORE_TEXT.won}</span>
              </div>

              <PriceDisclosureLine disclosure={disclosure} />

              {cardBest && typeof cardBest.minSpend === "number" && cardBest.minSpend > 0 && (
                <p className="text-[11px] text-[#c2410c] font-medium">
                  {cardBest.monthlyAfterCard <= 0
                    ? STORE_TEXT.cardFullDiscount
                    : `${STORE_TEXT.cardDiscountBadge} ~${cardBest.monthlyAfterCard.toLocaleString()}${STORE_TEXT.won}`}
                  <span className="text-muted-foreground ml-1">
                    (제휴카드 전월 {cardBest.minSpend.toLocaleString()}원 이상 사용 시)
                  </span>
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm font-medium text-muted-foreground">
              {STORE_TEXT.consultNotice}
            </p>
          )}
        </div>

        {badges.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1 pt-1 border-t border-border/40">
            {badges.slice(0, 2).map((b) => (
              <span
                key={b.id}
                className="inline-block px-1.5 py-0.5 text-xs font-medium rounded bg-[#c2410c]/10 text-[#c2410c]"
              >
                {b.text}
              </span>
            ))}
          </div>
        )}
      </div>
    </Link>
  );
}

export default StoreProductCard;
