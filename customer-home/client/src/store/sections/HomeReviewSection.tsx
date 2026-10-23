import React, { useMemo, useState, useRef, useCallback } from "react";
import { Link } from "wouter";
import { ChevronRight, Star } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { STORE_TEXT } from "../storeTexts";
import { reviewTitleShown } from "../storeTypeOptions";
import { formatReviewDate } from "../StoreReviewSection";
import { HOME_BOTTOM_TEXT } from "./homeBottomTexts";

export function HomeReviewSection() {
  const { data, isLoading, isError, refetch } = trpc.store.reviews.useQuery();

  const items = useMemo(() => data?.items || [], [data]);

  const summary = useMemo(() => {
    if (items.length === 0) return null;
    const total = items.length;
    const sum = items.reduce((acc, r) => acc + (r.rating || 0), 0);
    const avg = (sum / total).toFixed(1);
    return { count: total, avg };
  }, [items]);

  const [reviewIndex, setReviewIndex] = useState(0);
  const reviewTrackRef = useRef<HTMLDivElement>(null);

  const handleReviewScroll = useCallback(() => {
    const el = reviewTrackRef.current;
    if (!el || el.clientWidth === 0) return;
    const first = el.firstElementChild as HTMLElement | null;
    const cardWidth = first ? first.offsetWidth + 16 : el.clientWidth;
    const idx = Math.min(items.length - 1, Math.max(0, Math.round(el.scrollLeft / cardWidth)));
    if (idx !== reviewIndex) setReviewIndex(idx);
  }, [items.length, reviewIndex]);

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

  if (items.length === 0) return null;

  return (
    <section className="relative w-full mb-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-4 gap-2">
        <div>
          <h2 className="text-xl md:text-2xl font-bold text-foreground">
            {STORE_TEXT.reviewSectionTitle}
          </h2>
          {summary && (
            <p className="text-xs text-muted-foreground mt-1">
              {HOME_BOTTOM_TEXT.reviewSummaryPrefix}
              <span className="font-semibold text-foreground">
                {HOME_BOTTOM_TEXT.reviewSummaryCount(summary.count)}
              </span>
              <span>{HOME_BOTTOM_TEXT.reviewSummaryAvg(summary.avg)}</span>
            </p>
          )}
        </div>
        <Link
          href="/reviews"
          className="text-xs font-semibold text-muted-foreground hover:text-foreground flex items-center gap-0.5 self-start md:self-auto min-h-[44px]"
        >
          <span>{STORE_TEXT.viewMoreReviews}</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* 손으로만 넘기는 가로 scroll-snap */}
      <div
        ref={reviewTrackRef}
        onScroll={handleReviewScroll}
        className="w-full overflow-x-auto pb-4 pt-1 flex gap-4 snap-x snap-mandatory"
        style={{ scrollSnapType: "x mandatory" }}
      >
        {items.map((r) => {
          const reviewDate = formatReviewDate(r.createdAt);
          return (
            <div
              key={r.id}
              className="snap-start shrink-0 w-[calc(100%-20px)] sm:w-[300px] md:w-[320px] bg-card border border-border rounded-lg p-4 flex flex-col justify-between gap-3 shadow-sm hover:border-primary/40 transition-colors"
              style={{ scrollSnapAlign: "start" }}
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
                    {r.option && (
                      <span className="text-[11px] text-muted-foreground truncate max-w-[120px]">
                        {r.option}
                      </span>
                    )}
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
                  <h3 className="text-xs font-bold text-foreground line-clamp-1">
                    {r.title}
                  </h3>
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
                    className="text-[11px] text-muted-foreground hover:text-foreground underline min-h-[36px] flex items-center"
                  >
                    {STORE_TEXT.officialReviewSource}
                  </a>
                </div>
              )}
              {r.source !== "coway.com" && (
                <div className="pt-2 border-t border-border/60">
                  <p className="text-[11px] text-muted-foreground min-h-[36px] flex items-center">
                    {STORE_TEXT.ownReviewNotice}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {items.length > 0 && (
        <div className="flex justify-end mt-2 px-1">
          <span className="text-xs text-muted-foreground font-mono" aria-live="polite">
            {reviewIndex + 1} / {items.length}
          </span>
        </div>
      )}
    </section>
  );
}

export default HomeReviewSection;
