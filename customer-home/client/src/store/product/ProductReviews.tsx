import React, { useState } from "react";
import { Link } from "wouter";
import { ChevronRight, Edit3 } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { StoreReviewSection } from "../StoreReviewSection";
import { STORE_TEXT } from "../storeTexts";
import { canWriteReview } from "../storeReviewForm.logic";
import { StoreReviewForm } from "../StoreReviewForm";

interface ProductReviewsProps {
  productId: string;
  productCategory?: string;
}

export function ProductReviews({ productId, productCategory }: ProductReviewsProps) {
  const [formOpen, setFormOpen] = useState(false);

  const productQuery = trpc.store.product.useQuery(
    { id: productId },
    { enabled: Boolean(productId) && !productCategory, staleTime: 60_000 }
  );

  const effectiveCategory = productCategory ?? productQuery.data?.category;
  const allowWrite = canWriteReview(effectiveCategory);

  const reviewsQuery = trpc.store.reviews.useQuery(
    { productId },
    { enabled: Boolean(productId), staleTime: 60_000 }
  );

  const allReviews = reviewsQuery.data?.items ?? [];
  const displayReviews = allReviews.slice(0, 6);

  if (allReviews.length === 0 && !allowWrite) {
    return null;
  }

  return (
    <section className="mt-12 pt-8 border-t border-border">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-xl font-bold text-foreground">
          {STORE_TEXT.productReviewsTitle}
        </h3>
        <div className="flex items-center gap-3">
          {allowWrite && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 text-xs flex items-center gap-1.5"
              onClick={() => setFormOpen((prev) => !prev)}
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{STORE_TEXT.writeReviewBtn}</span>
            </Button>
          )}
          {allReviews.length > 0 && (
            <Link
              href="/reviews"
              className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 font-medium"
            >
              {STORE_TEXT.viewAllReviews}
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </div>

      {formOpen && allowWrite && (
        <div className="mb-6">
          <StoreReviewForm
            productId={productId}
            onDone={() => reviewsQuery.refetch()}
          />
        </div>
      )}

      {allReviews.length > 0 ? (
        <StoreReviewSection reviews={displayReviews} />
      ) : (
        <div className="py-8 text-center text-xs text-muted-foreground">
          {STORE_TEXT.reviewsEmpty}
        </div>
      )}
    </section>
  );
}

export default ProductReviews;
