import React, { useState, useMemo, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { reviewCategoriesFor, mergeReviewPages } from "../storePageLogic";
import { STORE_REVIEWS_TITLE } from "@shared/storeTitles";
import { STORE_TEXT } from "../storeTexts";
import { StoreLayout } from "../StoreLayout";
import { StoreReviewSection } from "../StoreReviewSection";
import { StoreSkeleton } from "../StoreSkeleton";
import { useStoreTitle } from "../useStoreTitle";
import type { StoreReview } from "@shared/storeTypes";

export function StoreReviews() {
  useStoreTitle(STORE_REVIEWS_TITLE);
  const [selectedSlug, setSelectedSlug] = useState<string>("");
  const [accumulatedReviews, setAccumulatedReviews] = useState<StoreReview[]>([]);
  const [cursor, setCursor] = useState<{ createdAt: string; id: string } | null>(null);
  const [hasMore, setHasMore] = useState(false);

  const { data: tree } = trpc.store.categories.useQuery();
  const rootCategories = useMemo(
    () => (tree || []).filter((c) => !c.parentId && c.visible !== false),
    [tree]
  );

  const selectedCatNode = useMemo(
    () => rootCategories.find((c) => c.slug === selectedSlug),
    [rootCategories, selectedSlug]
  );

  const categoriesFilter = useMemo(() => {
    if (!selectedCatNode) return undefined;
    return reviewCategoriesFor(selectedCatNode);
  }, [selectedCatNode]);

  // 카테고리 필터 변경 시 누적 초기화
  useEffect(() => {
    setAccumulatedReviews([]);
    setCursor(null);
  }, [selectedSlug]);

  const { data, isLoading, isFetching, refetch } = trpc.store.reviews.useQuery(
    { categories: categoriesFilter, cursor: cursor || undefined },
    { staleTime: 60000 }
  );

  useEffect(() => {
    if (data?.items) {
      setAccumulatedReviews((prev) => mergeReviewPages(prev, data.items));
      setHasMore(Boolean(data.nextCursor));
    }
  }, [data]);

  const handleLoadMore = () => {
    if (data?.nextCursor) {
      setCursor(data.nextCursor);
    }
  };

  return (
    <StoreLayout>
      <div className="py-4 md:py-8">
        <h1 className="text-2xl md:text-3xl font-bold text-foreground mb-6">
          {STORE_TEXT.navReviews}
        </h1>

        {/* 대분류 필터 탭 */}
        {rootCategories.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-2 mb-8 scrollbar-none">
            <button
              type="button"
              onClick={() => setSelectedSlug("")}
              className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap min-h-[38px] transition-colors ${
                !selectedSlug
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted/60 text-muted-foreground hover:text-foreground"
              }`}
            >
              {STORE_TEXT.viewAll}
            </button>
            {rootCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedSlug(cat.slug)}
                className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap min-h-[38px] transition-colors ${
                  selectedSlug === cat.slug
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted/60 text-muted-foreground hover:text-foreground"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}

        {isLoading && accumulatedReviews.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <StoreSkeleton key={i} className="h-44 rounded-lg" />
            ))}
          </div>
        ) : (
          <div>
            <StoreReviewSection reviews={accumulatedReviews} />

            {hasMore && (
              <div className="flex justify-center mt-10">
                <button
                  type="button"
                  disabled={isFetching}
                  onClick={handleLoadMore}
                  className="px-8 py-3 rounded-lg border border-border bg-card text-foreground text-sm font-semibold hover:border-primary min-h-[44px] transition-colors"
                >
                  {isFetching ? STORE_TEXT.calculating : STORE_TEXT.loadMore}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </StoreLayout>
  );
}

export default StoreReviews;
