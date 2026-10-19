import React, { useState, useMemo } from "react";
import { Link } from "wouter";
import { Package } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { formatFee } from "../storePrice";
import { cardThumb } from "../storeTypeOptions";
import { HOME_BOTTOM_TEXT } from "./homeBottomTexts";
import { selectDefaultPriceCell, formatTermCare } from "./homeTopLogic";
import { getPriceDisclosure } from "@shared/priceDisclosure";
import { PriceDisclosureLine } from "../PriceDisclosureLine";
import {
  recommendProducts,
  buildFinderGroups,
  availableNeeds,
  availableSpaces,
  FinderChoices,
} from "./productFinderLogic";
import type { ProductFinderMap } from "@shared/homeLayout";

const chipBaseClass =
  "px-3 py-1.5 rounded-full text-xs font-semibold transition-colors min-h-[44px] flex items-center justify-center focus-visible:outline-2 focus-visible:outline-[var(--foreground)] focus-visible:outline-offset-2";

export interface HomeProductFinderProps {
  finder?: ProductFinderMap;
}

export function HomeProductFinder({ finder }: HomeProductFinderProps = {}) {
  const { data: published, isLoading, isError: isProdError } = trpc.products.published.useQuery();
  const [choices, setChoices] = useState<FinderChoices>({});
  const [loadedMap, setLoadedMap] = useState<Record<string, boolean>>({});
  const [errorMap, setErrorMap] = useState<Record<string, boolean>>({});

  const groups = useMemo(() => buildFinderGroups(HOME_BOTTOM_TEXT), []);
  const validNeeds = useMemo(
    () => availableNeeds(choices.space, published || [], finder),
    [choices.space, published, finder]
  );
  const validSpaces = useMemo(
    () => availableSpaces(choices.need, published || [], finder),
    [choices.need, published, finder]
  );
  const matched = useMemo(
    () => recommendProducts(published || [], choices, 3, finder),
    [published, choices, finder]
  );

  if (isLoading || isProdError || !published || published.length === 0) return null;

  return (
    <section className="mb-12 bg-card border border-border rounded-lg p-5 md:p-6 shadow-sm">
      <h2 className="text-xl md:text-2xl font-bold text-foreground mb-4">{HOME_BOTTOM_TEXT.finderTitle}</h2>

      <div className="flex flex-col gap-3 mb-6 bg-muted/20 p-4 rounded-lg border border-border/60">
        {/* 가구 인원 */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-muted-foreground w-16 shrink-0">{groups.household.label}</span>
          <div className="flex gap-1.5 flex-wrap">
            {groups.household.options.map(([val, label]) => {
              const active = choices.household === val;
              return (
                <button
                  key={val}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setChoices((p) => ({ ...p, household: p.household === val ? undefined : val }))}
                  className={`${chipBaseClass} ${active ? "bg-primary text-primary-foreground shadow-sm" : "bg-background border border-border text-foreground hover:border-primary/50"}`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 공간 */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-muted-foreground w-16 shrink-0">{groups.space.label}</span>
          <div className="flex gap-1.5 flex-wrap">
            {groups.space.options.filter(([val]) => validSpaces.includes(val)).map(([val, label]) => {
              const active = choices.space === val;
              return (
                <button
                  key={val}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    const nextSpace = choices.space === val ? undefined : val;
                    const nextNeeds = availableNeeds(nextSpace, published || [], finder);
                    const nextNeed = choices.need && nextNeeds.includes(choices.need) ? choices.need : undefined;
                    setChoices((p) => ({ ...p, space: nextSpace, need: nextNeed }));
                  }}
                  className={`${chipBaseClass} ${active ? "bg-primary text-primary-foreground shadow-sm" : "bg-background border border-border text-foreground hover:border-primary/50"}`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 고민 */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-muted-foreground w-16 shrink-0">{groups.need.label}</span>
          <div className="flex gap-1.5 flex-wrap">
            {groups.need.options.filter(([val]) => validNeeds.includes(val)).map(([val, label]) => {
              const active = choices.need === val;
              return (
                <button
                  key={val}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    const nextNeed = choices.need === val ? undefined : val;
                    const nextSpaces = availableSpaces(nextNeed, published || [], finder);
                    const nextSpace = choices.space && nextSpaces.includes(choices.space) ? choices.space : undefined;
                    setChoices((p) => ({ ...p, need: nextNeed, space: nextSpace }));
                  }}
                  className={`${chipBaseClass} ${active ? "bg-primary text-primary-foreground shadow-sm" : "bg-background border border-border text-foreground hover:border-primary/50"}`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {matched.length === 0 ? (
        <div className="py-12 px-4 text-center text-sm text-muted-foreground bg-muted/10 rounded-lg border border-dashed border-border/80">
          <p>{HOME_BOTTOM_TEXT.noProductMatched}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {matched.map((p) => {
            const disclosure = getPriceDisclosure(p.priceTable, { fallbackAsOf: p.updatedAt });
            const feeFormatted = disclosure ? formatFee(disclosure.monthlyFee) : null;
            const img = cardThumb(p);
            const isLoaded = !!loadedMap[p.id];
            const isError = !!errorMap[p.id];
            const hasImg = Boolean(img && !isError);

            return (
              <div key={p.id} className="bg-card border border-border rounded-lg p-4 flex flex-col justify-between shadow-sm hover:border-primary/40 transition-colors">
                <div className="flex flex-col gap-2">
                  <div className={`w-full aspect-[4/3] bg-muted/20 rounded-lg overflow-hidden flex items-center justify-center relative ${!isLoaded && hasImg ? "hd2-shimmer" : ""}`}>
                    {hasImg ? (
                      <img
                        src={img}
                        alt={p.name}
                        width={240}
                        height={180}
                        loading="lazy"
                        decoding="async"
                        onLoad={() => setLoadedMap((prev) => ({ ...prev, [p.id]: true }))}
                        onError={() => setErrorMap((prev) => ({ ...prev, [p.id]: true }))}
                        className={`w-full h-full object-cover transition-opacity duration-200 ${isLoaded ? "opacity-100" : "opacity-0"}`}
                      />
                    ) : (
                      <div role="img" aria-label={p.name} className="w-full h-full flex items-center justify-center text-muted-foreground/30 bg-muted/30">
                        <Package className="w-8 h-8" />
                      </div>
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-foreground line-clamp-1 mt-1">{p.name}</h3>
                  <div className="flex flex-col gap-0.5">
                    {feeFormatted && (
                      <p className="text-sm font-black text-foreground">{HOME_BOTTOM_TEXT.perMonthPrefix}{feeFormatted}{HOME_BOTTOM_TEXT.wonSuffix}</p>
                    )}
                    <PriceDisclosureLine disclosure={disclosure} />
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-border/60 flex justify-end">
                  <Link href={`/product/${p.id}`} className="h-11 px-4 rounded-lg bg-primary text-primary-foreground font-semibold text-xs hover:opacity-90 transition-all flex items-center justify-center shadow-sm min-h-[44px]">
                    {HOME_BOTTOM_TEXT.detailView}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default HomeProductFinder;
