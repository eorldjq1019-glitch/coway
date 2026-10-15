import React from "react";
import { Link } from "wouter";
import { ChevronRight } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { StoreReviewSection } from "../StoreReviewSection";
import { STORE_TEXT } from "../storeTexts";

interface ProductReviewsProps {
  productId: string;
}

export function ProductReviews({ productId }: ProductReviewsProps) {
  const reviewsQuery = trpc.store.reviews.useQuery(
    { productId },
    { enabled: Boolean(productId), staleTime: 60_000 }
  );

  const allReviews = reviewsQuery.data?.items ?? [];
  if (allReviews.length === 0) return null;

  const displayReviews = allReviews.slice(0, 6);

  return (
    <section className="mt-12 pt-8 border-t border-border">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-xl font-bold text-foreground">
          {STORE_TEXT.productReviewsTitle}
        </h3>
        <Link
          href="/reviews"
          className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 font-medium"
        >
          {STORE_TEXT.viewAllReviews}
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>
      <StoreReviewSection reviews={displayReviews} />
    </section>
  );
}

export default ProductReviews;
