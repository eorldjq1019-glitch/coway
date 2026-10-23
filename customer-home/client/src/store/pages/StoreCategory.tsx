import React, { useState, useMemo } from "react";
import { useRoute } from "wouter";
import { trpc } from "@/lib/trpc";
import { findCategory, productsForCategory, sortProducts, paginate } from "../storePageLogic";
import { storeCategoryTitle, STORE_NOT_FOUND_TITLE, STORE_HOME_TITLE } from "@shared/storeTitles";
import { STORE_TEXT } from "../storeTexts";
import { StoreLayout } from "../StoreLayout";
import { StoreProductCard } from "../StoreProductCard";
import { StoreNotFound } from "../StoreNotFound";
import { StoreSkeleton } from "../StoreSkeleton";
import { StoreQueryError } from "../StoreQueryError";
import { useStoreTitle } from "../useStoreTitle";
import { StoreBreadcrumb } from "../StoreBreadcrumb";

export function StoreCategory() {
  const [, params] = useRoute("/c/:slug");
  const slug = params?.slug || "";
  const [selectedSubSlug, setSelectedSubSlug] = useState<string>("");
  const [sortMode, setSortMode] = useState<"recommend" | "price_asc" | "price_desc">("recommend");
  const [page, setPage] = useState(1);

  const catQuery = trpc.store.categories.useQuery();
  const prodQuery = trpc.products.published.useQuery();
  const pricingQuery = trpc.pricingRules.get.useQuery();
  const tree = catQuery.data;
  const published = prodQuery.data;
  const pricingRules = pricingQuery.data;
  const isCatLoading = catQuery.isLoading;
  const isProdLoading = prodQuery.isLoading;
  const isError = catQuery.isError || prodQuery.isError || pricingQuery.isError;

  const handleRetry = () => {
    if (catQuery.isError) catQuery.refetch();
    if (prodQuery.isError) prodQuery.refetch();
    if (pricingQuery.isError) pricingQuery.refetch();
  };

  const category = useMemo(() => (!tree || !slug ? null : findCategory(tree, slug)), [tree, slug]);
  const title = isCatLoading ? null : isError ? STORE_HOME_TITLE : category ? storeCategoryTitle(category.name) : STORE_NOT_FOUND_TITLE;
  useStoreTitle(title);

  const productsById = useMemo(() => {
    const map: Record<string, any> = {};
    for (const p of published || []) map[p.id] = p;
    return map;
  }, [published]);

  const activeNode = useMemo(() => {
    if (!category) return null;
    if (selectedSubSlug && category.children?.length) {
      return category.children.find((c) => c.slug === selectedSubSlug) || category;
    }
    return category;
  }, [category, selectedSubSlug]);

  const rawProducts = useMemo(() => (!activeNode ? [] : productsForCategory(activeNode, productsById)), [activeNode, productsById]);
  const sortedProducts = useMemo(() => sortProducts(rawProducts, sortMode, pricingRules), [rawProducts, sortMode, pricingRules]);
  const visibleProducts = useMemo(() => paginate(sortedProducts, page, 20), [sortedProducts, page]);

  if (isCatLoading || isProdLoading) {
    return (
      <StoreLayout>
        <div className="py-6 space-y-4">
          <StoreSkeleton className="w-48 h-8 rounded" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <StoreSkeleton key={i} className="aspect-[3/4] rounded-lg" />
            ))}
          </div>
        </div>
      </StoreLayout>
    );
  }

  if (isError) {
    return (
      <StoreLayout>
        <StoreQueryError onRetry={handleRetry} />
      </StoreLayout>
    );
  }

  if (!category) {
    return (
      <StoreLayout>
        <StoreNotFound />
      </StoreLayout>
    );
  }

  const isRoot = !category.parentId;
  const children = category.children || [];
  const hasMore = visibleProducts.length < sortedProducts.length;

  return (
    <StoreLayout>
      <div className="py-2 md:py-4">
        <StoreBreadcrumb
          items={[
            { label: STORE_TEXT.home, href: "/" },
            { label: category.name },
          ]}
        />
        <h1 className="text-2xl md:text-3xl font-bold text-foreground mb-4">{category.name}</h1>
        {isRoot && children.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-2 mb-6 scrollbar-none">
            <button
              type="button"
              onClick={() => { setSelectedSubSlug(""); setPage(1); }}
              className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap min-h-[38px] transition-colors ${
                !selectedSubSlug ? "bg-primary text-primary-foreground" : "bg-muted/60 text-muted-foreground hover:text-foreground"
              }`}
            >
              {STORE_TEXT.viewAll}
            </button>
            {children.map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => { setSelectedSubSlug(sub.slug); setPage(1); }}
                className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap min-h-[38px] transition-colors ${
                  selectedSubSlug === sub.slug ? "bg-primary text-primary-foreground" : "bg-muted/60 text-muted-foreground hover:text-foreground"
                }`}
              >
                {sub.name}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between pb-4 mb-4 border-b border-border/60">
          <span className="text-xs md:text-sm text-muted-foreground font-medium">
            {STORE_TEXT.totalCount(sortedProducts.length)}
          </span>
          <div className="flex items-center gap-1.5 md:gap-2">
            {[
              { mode: "recommend" as const, label: STORE_TEXT.sortRecommend },
              { mode: "price_asc" as const, label: STORE_TEXT.sortPriceAsc },
              { mode: "price_desc" as const, label: STORE_TEXT.sortPriceDesc },
            ].map((s) => (
              <button
                key={s.mode}
                type="button"
                onClick={() => setSortMode(s.mode)}
                className={`text-xs px-2.5 py-1 rounded min-h-[32px] transition-colors ${
                  sortMode === s.mode ? "font-bold text-primary bg-primary/10" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {sortedProducts.length === 0 ? (
          <div className="py-20 text-center flex flex-col items-center gap-3">
            <p className="text-sm text-muted-foreground">{STORE_TEXT.categoryEmpty}</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
            {visibleProducts.map((p) => (
              <StoreProductCard key={p.id} product={p} rules={pricingRules} />
            ))}
          </div>
        )}

        {hasMore && (
          <div className="flex justify-center mt-10">
            <button
              type="button"
              onClick={() => setPage((prev) => prev + 1)}
              className="px-8 py-3 rounded-lg border border-border bg-card text-foreground text-sm font-semibold hover:border-primary min-h-[44px] transition-colors"
            >
              {STORE_TEXT.loadMore}
            </button>
          </div>
        )}
      </div>
    </StoreLayout>
  );
}

export default StoreCategory;
