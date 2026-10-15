import React from "react";
import { Star } from "lucide-react";
import type { StoreReview } from "@shared/storeTypes";
import { STORE_TEXT } from "./storeTexts";

interface StoreReviewSectionProps {
  reviews: StoreReview[];
}

export function StoreReviewSection({ reviews }: StoreReviewSectionProps) {
  if (!reviews || reviews.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-muted-foreground">
        {STORE_TEXT.reviewsEmpty}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {reviews.map((r) => (
        <div
          key={r.id}
          className="bg-card border border-border rounded-lg p-4 flex flex-col justify-between gap-3 shadow-sm hover:border-primary/40 transition-colors"
        >
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-0.5 text-[#ea580c]">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`w-3.5 h-3.5 ${
                      i < r.rating ? "fill-[#ea580c] text-[#ea580c]" : "text-border"
                    }`}
                  />
                ))}
              </div>
              <span className="text-xs text-muted-foreground font-mono">
                {r.authorMasked}
              </span>
            </div>

            {r.productCategory && (
              <span className="text-[11px] font-medium text-primary px-1.5 py-0.5 rounded bg-primary/10 w-fit">
                {r.productCategory}
              </span>
            )}

            <p className="text-xs text-foreground/90 line-clamp-4 leading-relaxed">
              {r.body}
            </p>
          </div>

          {r.imageUrl && (
            <div className="w-16 h-16 rounded overflow-hidden border border-border/80 bg-muted/30 shrink-0 self-end">
              <img
                src={r.imageUrl}
                alt={r.productCategory || ""}
                loading="lazy"
                className="w-full h-full object-cover"
              />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export default StoreReviewSection;
