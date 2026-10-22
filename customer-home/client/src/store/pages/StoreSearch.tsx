import React, { useState, useMemo, useEffect } from "react";
import { Search } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { searchProducts, paginate } from "../storePageLogic";
import { storeSearchTitle, STORE_HOME_TITLE } from "@shared/storeTitles";
import { STORE_TEXT } from "../storeTexts";
import { StoreLayout } from "../StoreLayout";
import { StoreProductCard } from "../StoreProductCard";
import { StoreSkeleton } from "../StoreSkeleton";
import { StoreQueryError } from "../StoreQueryError";
import { useStoreTitle } from "../useStoreTitle";

export function StoreSearch() {
  const [searchTerm, setSearchTerm] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [page, setPage] = useState(1);

  const prodQuery = trpc.products.published.useQuery();
  const catQuery = trpc.store.categories.useQuery();
  const pricingRulesQuery = trpc.pricingRules.get.useQuery();
  const published = prodQuery.data;
  const tree = catQuery.data;
  const pricingRules = pricingRulesQuery.data;
  const isProdLoading = prodQuery.isLoading;
  const isCatLoading = catQuery.isLoading;
  const isError = prodQuery.isError || catQuery.isError || pricingRulesQuery.isError;

  const handleRetry = () => {
    if (prodQuery.isError) prodQuery.refetch();
    if (catQuery.isError) catQuery.refetch();
    if (pricingRulesQuery.isError) pricingRulesQuery.refetch();
  };

  useStoreTitle(isError ? STORE_HOME_TITLE : storeSearchTitle(submittedQuery));

  useEffect(() => {
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search);
      const q = p.get("q") || "";
      if (q) {
        setSearchTerm(q);
        setSubmittedQuery(q);
      }
    }
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedQuery(searchTerm.trim());
    setPage(1);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("q", searchTerm.trim());
      window.history.replaceState({}, "", url.toString());
    }
  };

  const results = useMemo(() => {
    if (!submittedQuery || submittedQuery.length < 2) return [];
    return searchProducts(published || [], tree || [], submittedQuery);
  }, [submittedQuery, published, tree]);

  const visibleResults = useMemo(() => paginate(results, page, 20), [results, page]);
  const hasMore = visibleResults.length < results.length;

  return (
    <StoreLayout>
      <meta name="robots" content="noindex" />
      <div className="py-4 md:py-8 max-w-4xl mx-auto">
        <form onSubmit={handleSearchSubmit} className="mb-8">
          <div className="flex items-center w-full min-h-[50px] bg-background border-2 border-border rounded-xl focus-within:border-primary shadow-sm">
            <input
              type="text"
              aria-label={"\uC0C1\uD488 \uAC80\uC0C9"}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={STORE_TEXT.searchPlaceholder}
              className="flex-1 px-4 py-3.5 bg-transparent text-sm focus:outline-none"
            />
            <button
              type="submit"
              className="mr-1 p-2 text-muted-foreground hover:text-primary transition-colors min-h-[44px] min-w-[44px] shrink-0 flex items-center justify-center"
              aria-label={STORE_TEXT.search}
            >
              <Search className="w-5 h-5" />
            </button>
          </div>
          {submittedQuery.length > 0 && submittedQuery.length < 2 && (
            <p className="text-xs text-destructive mt-2">{STORE_TEXT.searchGuide}</p>
          )}
        </form>

        {isError ? (
          <StoreQueryError onRetry={handleRetry} />
        ) : isProdLoading || isCatLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <StoreSkeleton key={i} className="aspect-[3/4] rounded-lg" />
            ))}
          </div>
        ) : submittedQuery.length >= 2 ? (
          <div>
            <div className="pb-4 mb-6 border-b border-border/60">
              <span className="text-sm font-semibold text-foreground">
                {STORE_TEXT.searchResultCount(submittedQuery, results.length)}
              </span>
            </div>

            {results.length === 0 ? (
              <div className="py-20 text-center flex flex-col items-center gap-3">
                <p className="text-sm text-muted-foreground">{STORE_TEXT.searchEmpty}</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
                {visibleResults.map((p) => (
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
        ) : null}
      </div>
    </StoreLayout>
  );
}

export default StoreSearch;
