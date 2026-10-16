import React, { useState, useMemo, useRef, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { bestFive } from "../storePageLogic";
import { StoreSkeleton } from "../StoreSkeleton";
import { bestCardModel, BestCardModel } from "./homeTopLogic";
import { HomeBestCard } from "./HomeBestCard";
import { HOME_TOP_TEXT } from "./homeTopTexts";

export function HomeBestSection() {
  const { data: tree, isLoading: isCatLoading, isError: isCatError, refetch: refetchCat } = trpc.store.categories.useQuery();
  const { data: published, isLoading: isProdLoading, isError: isProdError, refetch: refetchProd } = trpc.products.published.useQuery();

  const [selectedSlug, setSelectedSlug] = useState<string>("");

  const rootCategories = useMemo(() => {
    const list = tree || [];
    return list.filter((c) => !c.parentId && c.visible !== false);
  }, [tree]);

  const activeCategory = useMemo(() => {
    if (!rootCategories.length) return null;
    return rootCategories.find((c) => c.slug === selectedSlug) || rootCategories[0];
  }, [rootCategories, selectedSlug]);

  const productsById = useMemo(() => {
    const map: Record<string, any> = {};
    for (const p of published || []) map[p.id] = p;
    return map;
  }, [published]);

  const bestList = useMemo(() => {
    if (!activeCategory) return [];
    const prods = bestFive(activeCategory, productsById);
    const models: BestCardModel[] = [];
    prods.forEach((p, idx) => {
      const model = bestCardModel(p, idx + 1);
      if (model) models.push(model);
    });
    return models;
  }, [activeCategory, productsById]);

  const [bestIndex, setBestIndex] = useState(0);
  const bestTrackRef = useRef<HTMLDivElement>(null);

  const handleBestScroll = useCallback(() => {
    const el = bestTrackRef.current;
    if (!el || el.clientWidth === 0) return;
    const first = el.firstElementChild as HTMLElement | null;
    const cardWidth = first ? first.offsetWidth + 16 : el.clientWidth;
    const idx = Math.min(bestList.length - 1, Math.max(0, Math.round(el.scrollLeft / cardWidth)));
    if (idx !== bestIndex) setBestIndex(idx);
  }, [bestList.length, bestIndex]);

  if (isCatLoading || isProdLoading) {
    return (
      <section className="mb-12">
        <StoreSkeleton className="w-36 h-6 mb-4 rounded" />
        <div className="flex flex-col gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <StoreSkeleton key={i} className="h-40 rounded-lg" />
          ))}
        </div>
      </section>
    );
  }

  if (isCatError) {
    return (
      <div className="w-full py-6 text-center border border-border rounded-lg mb-8 flex flex-col items-center gap-2">
        <p className="text-xs text-muted-foreground">{HOME_TOP_TEXT.generalError}</p>
        <button
          type="button"
          onClick={() => refetchCat()}
          className="text-xs text-primary font-semibold hover:underline"
        >
          {HOME_TOP_TEXT.retry}
        </button>
      </div>
    );
  }

  if (isProdError) {
    return (
      <div className="w-full py-6 text-center border border-border rounded-lg mb-8 flex flex-col items-center gap-3">
        <p className="text-xs text-muted-foreground">{HOME_TOP_TEXT.productFetchError}</p>
        <button
          type="button"
          onClick={() => refetchProd()}
          className="min-h-[44px] px-4 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 active:scale-[0.99] transition-all flex items-center justify-center shadow-sm"
        >
          {HOME_TOP_TEXT.retry}
        </button>
      </div>
    );
  }

  if (rootCategories.length === 0 || bestList.length === 0) return null;

  return (
    <section className="mb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <h2 className="text-xl md:text-2xl font-bold text-foreground">
          {HOME_TOP_TEXT.bestSectionTitle}
        </h2>

        {rootCategories.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
            {rootCategories.map((cat) => {
              const isActive = cat.slug === activeCategory?.slug;
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => {
                    setSelectedSlug(cat.slug);
                    setBestIndex(0);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors min-h-[44px] flex items-center justify-center focus-visible:outline-2 focus-visible:outline-[var(--foreground)] focus-visible:outline-offset-2 ${
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted/60 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div
        ref={bestTrackRef}
        onScroll={handleBestScroll}
        className="w-full overflow-x-auto pb-4 pt-1 flex gap-4 snap-x snap-mandatory"
        style={{ scrollSnapType: "x mandatory" }}
      >
        {bestList.map((item) => (
          <div
            key={item.id}
            className="snap-start shrink-0 w-[calc(100%-20px)] sm:w-[360px] md:w-[400px]"
            style={{ scrollSnapAlign: "start" }}
          >
            <HomeBestCard item={item} />
          </div>
        ))}
      </div>
      {bestList.length > 0 && (
        <div className="flex justify-end mt-2 px-1">
          <span className="text-xs text-muted-foreground font-mono" aria-live="polite">
            {bestIndex + 1} / {bestList.length}
          </span>
        </div>
      )}
    </section>
  );
}

export default HomeBestSection;
