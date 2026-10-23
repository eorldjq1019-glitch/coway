import React from "react";
import { Star } from "lucide-react";
import type { StoreReview } from "@shared/storeTypes";
import { STORE_TEXT } from "./storeTexts";
import { reviewTitleShown } from "./storeTypeOptions";

export function formatReviewDate(createdAt?: string | Date | number | null): string | null {
  if (!createdAt) return null;
  const d = new Date(createdAt);
  const time = d.getTime();
  if (isNaN(time) || time <= 0) return null;

  const kst = new Date(time + 9 * 60 * 60 * 1000);
  const year = kst.getUTCFullYear();
  const month = String(kst.getUTCMonth() + 1).padStart(2, "0");
  if (year <= 1970) return null;
  return `${year}.${month}`;
}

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
      {reviews.map((r) => {
        const reviewDate = formatReviewDate(r.createdAt);
        return (
          <div
            key={r.id}
            className="bg-card border border-border rounded-lg p-4 flex flex-col justify-between gap-3 shadow-sm hover:border-primary/40 transition-colors"
          >
            <div className="flex flex-col gap-2">
              {r.source === "coway.com" && (
                <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 dark:text-emerald-400 px-1.5 py-0.5 rounded w-fit">
                  {STORE_TEXT.officialReviewBadge}
                </span>
              )}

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
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                  {r.option && <span className="text-[11px] text-muted-foreground truncate max-w-[120px]">{r.option}</span>}
                  <span>{r.authorMasked}</span>
                  {reviewDate && <span>{reviewDate}</span>}
                </div>
              </div>

              {r.productCategory && (
                <span className="text-[11px] font-medium text-primary px-1.5 py-0.5 rounded bg-primary/10 w-fit">
                  {r.productCategory}
                </span>
              )}

              {reviewTitleShown(r.title, r.body) && (
                <h4 className="text-xs font-bold text-foreground line-clamp-1">
                  {r.title}
                </h4>
              )}

              <p className="text-xs text-foreground/90 line-clamp-4 leading-relaxed">
                {r.body}
              </p>
            </div>

            {r.source === "coway.com" && r.sourceUrl && (
              <div className="pt-2 border-t border-border/60">
                <a
                  href={r.sourceUrl}
                  target="_blank"
                  rel="noopener nofollow"
                  className="text-[11px] text-muted-foreground hover:text-foreground underline"
                >
                  {STORE_TEXT.officialReviewSource}
                </a>
              </div>
            )}

            {r.source !== "coway.com" && (
              <div className="pt-2 border-t border-border/60">
                <p className="text-[11px] text-muted-foreground">
                  {STORE_TEXT.ownReviewNotice}
                </p>
              </div>
            )}

            {r.imageUrl && (
              <div className="w-16 h-16 rounded overflow-hidden border border-border/80 bg-muted/30 shrink-0 self-end">
                <img
                  src={r.imageUrl}
                  alt={STORE_TEXT.reviewPhotoAlt(r.productCategory)}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default StoreReviewSection;
