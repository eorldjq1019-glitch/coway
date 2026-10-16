import React, { useState, useMemo } from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { formatFee } from "../storePrice";
import { HOME_BOTTOM_TEXT } from "./homeBottomTexts";
import { selectDefaultPriceCell, formatTermCare } from "./homeTopLogic";
import {
  recommendProducts,
  buildFinderGroups,
  FinderChoices,
  HouseholdChoice,
  SpaceChoice,
  NeedChoice,
} from "./productFinderLogic";

export function HomeProductFinder() {
  const { data: published, isLoading, isError: isProdError } = trpc.products.published.useQuery();
  const [choices, setChoices] = useState<FinderChoices>({});

  const groups = useMemo(() => buildFinderGroups(HOME_BOTTOM_TEXT), []);

  const matchedProducts = useMemo(
    () => recommendProducts(published || [], choices, 3),
    [published, choices]
  );

  if (isLoading || isProdError || !published || published.length === 0) return null;

  return (
    <section className="mb-12 bg-card border border-border rounded-xl p-5 md:p-6 shadow-sm">
      <h2 className="text-xl md:text-2xl font-bold text-foreground mb-4">
        {HOME_BOTTOM_TEXT.finderTitle}
      </h2>

      <div className="flex flex-col gap-3 mb-6 bg-muted/20 p-4 rounded-lg border border-border/60">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-muted-foreground w-16 shrink-0">
            {groups.household.label}
          </span>
          <div className="flex gap-1.5 flex-wrap">
            {groups.household.options.map(([val, label]) => {
              const active = choices.household === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => setChoices((p) => ({ ...p, household: p.household === val ? undefined : val }))}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors min-h-[36px] ${
                    active ? "bg-primary text-primary-foreground shadow-sm" : "bg-background border border-border text-foreground hover:border-primary/50"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-muted-foreground w-16 shrink-0">
            {groups.space.label}
          </span>
          <div className="flex gap-1.5 flex-wrap">
            {groups.space.options.map(([val, label]) => {
              const active = choices.space === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => setChoices((p) => ({ ...p, space: p.space === val ? undefined : val }))}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors min-h-[36px] ${
                    active ? "bg-primary text-primary-foreground shadow-sm" : "bg-background border border-border text-foreground hover:border-primary/50"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-muted-foreground w-16 shrink-0">
            {groups.need.label}
          </span>
          <div className="flex gap-1.5 flex-wrap">
            {groups.need.options.map(([val, label]) => {
              const active = choices.need === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => setChoices((p) => ({ ...p, need: p.need === val ? undefined : val }))}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors min-h-[36px] ${
                    active ? "bg-primary text-primary-foreground shadow-sm" : "bg-background border border-border text-foreground hover:border-primary/50"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {matchedProducts.map((p) => {
          const cell = selectDefaultPriceCell(p.priceTable);
          const feeFormatted = cell ? formatFee(cell.monthlyFee) : null;
          const conditionText = cell ? formatTermCare(cell.term, cell.careType) : "";
          const img = p.galleryImages?.[0] || p.imageUrl || "";

          return (
            <div
              key={p.id}
              className="bg-card border border-border rounded-xl p-4 flex flex-col justify-between shadow-sm hover:border-primary/40 transition-colors"
            >
              <div className="flex flex-col gap-2">
                <div className="w-full aspect-[4/3] bg-muted/20 rounded-lg overflow-hidden flex items-center justify-center">
                  {img ? (
                    <img src={img} alt={p.name} width={240} height={180} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-xs font-semibold text-muted-foreground">{p.name.slice(0, 2)}</span>
                  )}
                </div>
                <h3 className="text-sm font-bold text-foreground line-clamp-1 mt-1">{p.name}</h3>
                <div className="flex flex-col gap-0.5">
                  {feeFormatted && (
                    <p className="text-sm font-black text-foreground">
                      {HOME_BOTTOM_TEXT.perMonthPrefix}{feeFormatted}{HOME_BOTTOM_TEXT.wonSuffix}
                    </p>
                  )}
                  {conditionText && (
                    <p className="text-[11px] text-muted-foreground font-medium">
                      {HOME_BOTTOM_TEXT.conditionWrap(conditionText)}
                    </p>
                  )}
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-border/60 flex justify-end">
                <Link
                  href={`/product/${p.id}`}
                  className="h-11 px-4 rounded-lg bg-primary text-primary-foreground font-semibold text-xs hover:opacity-90 active:scale-[0.99] transition-all flex items-center justify-center shadow-sm min-h-[44px]"
                >
                  {HOME_BOTTOM_TEXT.detailView}
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default HomeProductFinder;
