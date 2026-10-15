import React from "react";
import { Link } from "wouter";
import { ChevronRight } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { STORE_TEXT } from "../storeTexts";
import { StoreReviewSection } from "../StoreReviewSection";

export function HomeReviewSection() {
  const { data, isLoading, isError, refetch } = trpc.store.reviews.useQuery();

  if (isLoading) return null;
  if (isError) {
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

  const items = data?.items || [];
  if (items.length === 0) return null;

  return (
    <section className="mb-12">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl md:text-2xl font-bold text-foreground">
          {STORE_TEXT.reviewSectionTitle}
        </h2>
        <Link
          href="/reviews"
          className="text-xs font-semibold text-muted-foreground hover:text-foreground flex items-center gap-0.5"
        >
          <span>{STORE_TEXT.viewMoreReviews}</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <StoreReviewSection reviews={items.slice(0, 3)} />
    </section>
  );
}

export default HomeReviewSection;
