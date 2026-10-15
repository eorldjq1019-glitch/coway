import React, { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { bestFive } from "../storePageLogic";
import { STORE_TEXT } from "../storeTexts";
import { StoreProductCard } from "../StoreProductCard";
import { StoreSkeleton } from "../StoreSkeleton";

export function HomeBestSection() {
  const { data: tree, isLoading: isCatLoading, isError, refetch } = trpc.store.categories.useQuery();
  const { data: published, isLoading: isProdLoading } = trpc.products.published.useQuery();
  const { data: pricingRules } = trpc.pricingRules.get.useQuery();

  const [selectedSlug, setSelectedSlug] = useState<string>("");

  const rootCategories = useMemo(() => {
    return (tree || []).filter((c) => !c.parentId && c.visible !== false);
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
    return bestFive(activeCategory, productsById);
  }, [activeCategory, productsById]);

  if (isCatLoading || isProdLoading) {
    return (
      <section className="mb-12">
        <StoreSkeleton className="w-36 h-6 mb-4 rounded" />
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 md:gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <StoreSkeleton key={i} className="aspect-[3/4] rounded-lg" />
          ))}
        </div>
      </section>
    );
  }

  if (isError) {
    return (
      <div className="w-full py-6 text-center border border-border rounded-lg mb-8">
        <button
          type="button"
          onClick={() => refetch()}
          className="text-xs text-primary font-semibold hover:underline"
        >
          {STORE_TEXT.retry}
        </button>
      </div>
    );
  }

  if (rootCategories.length === 0 || bestList.length === 0) return null;

  return (
    <section className="mb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <h2 className="text-xl md:text-2xl font-bold text-foreground">
          {STORE_TEXT.bestSectionTitle}
        </h2>

        {rootCategories.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
            {rootCategories.map((cat) => {
              const isActive = cat.slug === activeCategory?.slug;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedSlug(cat.slug)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors min-h-[36px] ${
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

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 md:gap-4">
        {bestList.map((product) => (
          <StoreProductCard key={product.id} product={product} rules={pricingRules} />
        ))}
      </div>
    </section>
  );
}

export default HomeBestSection;
