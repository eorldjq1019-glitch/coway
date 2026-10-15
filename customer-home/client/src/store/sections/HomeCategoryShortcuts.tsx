import React, { useMemo } from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { galleryImages, productsForCategory } from "../storePageLogic";
import { STORE_TEXT } from "../storeTexts";
import { StoreSkeleton } from "../StoreSkeleton";

export function HomeCategoryShortcuts() {
  const { data: tree, isLoading: isCatLoading, isError: isCatError, refetch } = trpc.store.categories.useQuery();
  const { data: published, isLoading: isProdLoading } = trpc.products.published.useQuery();

  const productsById = useMemo(() => {
    const map: Record<string, any> = {};
    for (const p of published || []) map[p.id] = p;
    return map;
  }, [published]);

  if (isCatLoading || isProdLoading) {
    return (
      <div className="flex gap-4 overflow-x-auto pb-4 mb-8">
        {Array.from({ length: 5 }).map((_, i) => (
          <StoreSkeleton key={i} className="w-20 md:w-24 h-24 rounded-lg shrink-0" />
        ))}
      </div>
    );
  }

  if (isCatError) {
    return (
      <div className="w-full py-4 text-center border border-border rounded-lg mb-8">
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

  const rootCategories = (tree || []).filter((c) => !c.parentId && c.visible !== false);
  if (rootCategories.length === 0) return null;

  return (
    <section className="mb-8">
      <div className="flex gap-3 md:gap-4 overflow-x-auto pb-2 scrollbar-none md:grid md:grid-cols-5">
        {rootCategories.map((cat) => {
          const prods = productsForCategory(cat, productsById);
          const firstProd = prods[0];
          const images = firstProd ? galleryImages(firstProd) : [];
          const thumb = images[0] || "";

          return (
            <Link
              key={cat.id}
              href={`/c/${cat.slug}`}
              className="flex flex-col items-center gap-2 p-3 rounded-lg border border-border bg-card hover:border-primary/60 transition-all shrink-0 w-24 md:w-auto text-center group"
            >
              <div className="w-12 h-12 md:w-14 md:h-14 rounded-full bg-muted/30 border border-border/60 overflow-hidden flex items-center justify-center">
                {thumb ? (
                  <img
                    src={thumb}
                    alt={cat.name}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                ) : (
                  <span className="text-xs font-semibold text-muted-foreground">
                    {cat.name.slice(0, 2)}
                  </span>
                )}
              </div>
              <span className="text-xs md:text-sm font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-1">
                {cat.name}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export default HomeCategoryShortcuts;
