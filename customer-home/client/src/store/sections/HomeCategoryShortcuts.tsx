import React, { useMemo } from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { StoreSkeleton } from "../StoreSkeleton";
import { fixedGroupCategoryTiles, formatTermCare, type FixedGroupDef } from "./homeTopLogic";
import { HOME_TOP_TEXT } from "./homeTopTexts";
import { PriceDisclosureLine } from "../PriceDisclosureLine";

export interface HomeCategoryShortcutsProps {
  groups?: FixedGroupDef[];
}

export function HomeCategoryShortcuts({ groups }: HomeCategoryShortcutsProps = {}) {
  const { data: tree, isLoading: isCatLoading, isError: isCatError, refetch } = trpc.store.categories.useQuery();
  const { data: published, isLoading: isProdLoading, isError: isProdError } = trpc.products.published.useQuery();

  const tiles = useMemo(() => {
    return fixedGroupCategoryTiles(tree || [], published || [], groups);
  }, [tree, published, groups]);

  if (isCatLoading || isProdLoading) {
    return (
      <section className="mb-8">
        <StoreSkeleton className="w-48 h-6 mb-4 rounded" />
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 md:gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <StoreSkeleton key={i} className="min-h-[100px] h-28 rounded-xl" />
          ))}
        </div>
      </section>
    );
  }

  if (isProdError) return null;

  if (isCatError) {
    return (
      <div className="w-full py-6 text-center border border-border rounded-xl mb-8 flex flex-col items-center gap-2">
        <p className="text-xs text-muted-foreground">{HOME_TOP_TEXT.generalError}</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="text-xs text-primary font-semibold hover:underline"
        >
          {HOME_TOP_TEXT.retry}
        </button>
      </div>
    );
  }

  if (tiles.length === 0) return null;

  return (
    <section className="mb-10">
      <h2 className="text-lg md:text-xl font-bold text-foreground mb-4">
        {HOME_TOP_TEXT.searchSectionTitle}
      </h2>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 md:gap-4">
        {tiles.map((tile) => {
          const href = tile.slug.startsWith("/") ? tile.slug : `/c/${tile.slug}`;
          const minFee = tile.minFee;
          const hasPrice = typeof minFee === "number" && minFee > 0;
          const disclosure = (hasPrice && tile.minTerm && tile.minCare)
            ? {
                monthlyFee: minFee,
                termMonths: tile.minTerm,
                careType: tile.minCare,
                totalRental: minFee * tile.minTerm,
                asOf: null,
              }
            : null;

          return (
            <Link
              key={tile.name}
              href={href}
              className="flex items-center gap-3 p-3 md:p-4 rounded-xl border border-border bg-card hover:border-primary/60 transition-all min-h-[100px] shadow-sm group"
            >
              <div className="w-14 h-14 md:w-16 md:h-16 rounded-lg bg-muted/40 border border-border/60 overflow-hidden flex items-center justify-center shrink-0">
                {tile.iconProduct ? (
                  <img
                    src={tile.iconProduct}
                    alt={tile.name}
                    width={64}
                    height={64}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <span className="text-xs font-semibold text-muted-foreground">
                    {tile.name.slice(0, 2)}
                  </span>
                )}
              </div>

              <div className="flex-1 min-w-0 flex flex-col justify-center">
                <span className="text-sm md:text-base font-bold text-foreground group-hover:text-primary transition-colors line-clamp-1">
                  {tile.name}
                </span>

                {hasPrice ? (
                  <div className="mt-1">
                    <p className="text-xs md:text-sm font-extrabold text-foreground">
                      {HOME_TOP_TEXT.perMonthPrefix}
                      {minFee.toLocaleString()}
                      {HOME_TOP_TEXT.perMonthSuffix}
                    </p>
                    <PriceDisclosureLine disclosure={disclosure} />
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground mt-1 font-medium">
                    {HOME_TOP_TEXT.noPriceNotice}
                  </p>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export default HomeCategoryShortcuts;
