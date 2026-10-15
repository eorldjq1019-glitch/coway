import React, { useState, useMemo } from "react";
import { toast } from "sonner";
import { Eye, EyeOff, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import type { StoreReview } from "@shared/storeTypes";
import { StoreReviewSection } from "@/store/StoreReviewSection";
import { STORE_SITE_TEXT } from "@/lib/storeSiteAdminTexts";
import { ConfirmActionDialog } from "../ConfirmActionDialog";
import { ReviewTableRow } from "./ReviewModerateButtons";

type ReviewFilterTab = "all" | "pending" | "approved" | "hidden";

export function ReviewManagerTab() {
  const utils = trpc.useUtils();
  const reviewQuery = trpc.storeAdmin.reviewList.useQuery(undefined, { retry: false });
  const reviews = reviewQuery.data ?? [];

  const [filterTab, setFilterTab] = useState<ReviewFilterTab>("all");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<StoreReview | null>(null);

  const deleteMutation = trpc.storeAdmin.reviewDelete.useMutation({
    onSuccess: () => {
      toast.success(STORE_SITE_TEXT.deletedSuccess);
      setDeleteTarget(null);
      utils.storeAdmin.reviewList.invalidate();
    },
    onError: (err) => toast.error(err.message || STORE_SITE_TEXT.actionFailed),
  });

  const isSubmitting = deleteMutation.isPending;

  const counts = useMemo(() => {
    let pending = 0, approved = 0, hidden = 0;
    for (const r of reviews) {
      const isCoway = r.source === "coway.com";
      const isPending = r.moderation === "pending" || (!isCoway && r.visible === false && !r.moderation);
      if (isPending && !isCoway) pending += 1;
      else if (r.visible === true) approved += 1;
      else hidden += 1;
    }
    return { all: reviews.length, pending, approved, hidden };
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    if (filterTab === "all") return reviews;
    return reviews.filter((r) => {
      const isCoway = r.source === "coway.com";
      const isPending = r.moderation === "pending" || (!isCoway && r.visible === false && !r.moderation);
      if (filterTab === "pending") return isPending && !isCoway;
      if (filterTab === "approved") return r.visible === true;
      if (filterTab === "hidden") return !isPending && (r.visible === false || r.moderation === "hidden");
      return true;
    });
  }, [reviews, filterTab]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between p-3 rounded-lg border bg-[var(--admin-card-bg)] border-[var(--admin-card-border)] gap-2">
        <div className="flex items-center gap-2 text-xs text-[var(--admin-text-muted)]">
          <Info className="w-4 h-4 shrink-0 text-amber-500" />
          <span>{STORE_SITE_TEXT.reviewNotice}</span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 text-xs flex items-center gap-1 shrink-0"
          onClick={() => setPreviewOpen(!previewOpen)}
        >
          {previewOpen ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          {previewOpen ? "미리보기 닫기" : "미리보기 열기"}
        </Button>
      </div>

      {previewOpen && (
        <div className="p-4 rounded-lg border bg-muted/20 border-[var(--admin-card-border)] flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-semibold text-[var(--admin-text-main)]">{STORE_SITE_TEXT.reviewPreviewTitle}</span>
            <span className="text-[11px] text-[var(--admin-text-muted)]">{STORE_SITE_TEXT.reviewPreviewSub}</span>
          </div>
          <div className="p-4 rounded-lg bg-background border border-border">
            <StoreReviewSection reviews={reviews} />
          </div>
        </div>
      )}

      <div className="flex items-center gap-1 border-b border-[var(--admin-card-border)] pb-2 text-xs">
        <button
          type="button"
          className={`px-3 py-1.5 rounded font-medium ${filterTab === "all" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted/40"}`}
          onClick={() => setFilterTab("all")}
        >
          {STORE_SITE_TEXT.reviewFilterAll} ({counts.all})
        </button>
        <button
          type="button"
          className={`px-3 py-1.5 rounded font-medium ${filterTab === "pending" ? "bg-amber-600 text-white" : "text-muted-foreground hover:bg-muted/40"}`}
          onClick={() => setFilterTab("pending")}
        >
          {STORE_SITE_TEXT.reviewFilterPending} ({counts.pending})
        </button>
        <button
          type="button"
          className={`px-3 py-1.5 rounded font-medium ${filterTab === "approved" ? "bg-emerald-600 text-white" : "text-muted-foreground hover:bg-muted/40"}`}
          onClick={() => setFilterTab("approved")}
        >
          {STORE_SITE_TEXT.reviewFilterApproved} ({counts.approved})
        </button>
        <button
          type="button"
          className={`px-3 py-1.5 rounded font-medium ${filterTab === "hidden" ? "bg-zinc-600 text-white" : "text-muted-foreground hover:bg-muted/40"}`}
          onClick={() => setFilterTab("hidden")}
        >
          {STORE_SITE_TEXT.reviewFilterHidden} ({counts.hidden})
        </button>
      </div>

      <div className="rounded-lg border overflow-hidden bg-[var(--admin-card-bg)] border-[var(--admin-card-border)]">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-muted/40 border-b border-[var(--admin-card-border)] text-[var(--admin-text-muted)]">
              <tr>
                <th className="p-2.5 font-medium">{STORE_SITE_TEXT.reviewCategory}</th>
                <th className="p-2.5 font-medium">{STORE_SITE_TEXT.reviewRating}</th>
                <th className="p-2.5 font-medium">{STORE_SITE_TEXT.reviewAuthor}</th>
                <th className="p-2.5 font-medium">내용</th>
                <th className="p-2.5 font-medium">상태</th>
                <th className="p-2.5 font-medium">구분</th>
                <th className="p-2.5 font-medium">{STORE_SITE_TEXT.reviewDate}</th>
                <th className="p-2.5 font-medium text-right">관리</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--admin-card-border)] text-[var(--admin-text-main)]">
              {filteredReviews.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-[var(--admin-text-muted)]">{STORE_SITE_TEXT.reviewEmpty}</td>
                </tr>
              ) : (
                filteredReviews.map((r) => (
                  <ReviewTableRow key={r.id} review={r} onDelete={setDeleteTarget} isSubmitting={isSubmitting} />
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmActionDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={STORE_SITE_TEXT.reviewDeleteConfirmTitle}
        description={STORE_SITE_TEXT.deleteReviewConfirmMsg}
        confirmLabel={STORE_SITE_TEXT.deleteBtn}
        cancelLabel={STORE_SITE_TEXT.cancelBtn}
        danger
        pending={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate({ id: deleteTarget.id });
        }}
      />
    </div>
  );
}
