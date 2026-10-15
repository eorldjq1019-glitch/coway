import React, { useState } from "react";
import { toast } from "sonner";
import { Trash2, Eye, EyeOff, Info, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import type { StoreReview } from "@shared/storeTypes";
import { StoreReviewSection } from "@/store/StoreReviewSection";
import { STORE_SITE_TEXT } from "@/lib/storeSiteAdminTexts";
import { ConfirmActionDialog } from "../ConfirmActionDialog";

function formatReviewDate(val: any): string {
  if (!val) return "-";
  const d = new Date(val);
  return isNaN(d.getTime()) ? "-" : d.toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" });
}

export function ReviewManagerTab() {
  const utils = trpc.useUtils();
  const reviewQuery = trpc.storeAdmin.reviewList.useQuery(undefined, { retry: false });
  const reviews = reviewQuery.data ?? [];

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
          {previewOpen ? (
            <>
              <EyeOff className="w-3.5 h-3.5" />
              미리보기 닫기
            </>
          ) : (
            <>
              <Eye className="w-3.5 h-3.5" />
              미리보기 열기
            </>
          )}
        </Button>
      </div>

      {previewOpen && (
        <div className="p-4 rounded-lg border bg-muted/20 border-[var(--admin-card-border)] flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-semibold text-[var(--admin-text-main)]">
              {STORE_SITE_TEXT.reviewPreviewTitle}
            </span>
            <span className="text-[11px] text-[var(--admin-text-muted)]">
              {STORE_SITE_TEXT.reviewPreviewSub}
            </span>
          </div>
          <div className="p-4 rounded-lg bg-background border border-border">
            <StoreReviewSection reviews={reviews} />
          </div>
        </div>
      )}

      <div className="rounded-lg border overflow-hidden bg-[var(--admin-card-bg)] border-[var(--admin-card-border)]">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-muted/40 border-b border-[var(--admin-card-border)] text-[var(--admin-text-muted)]">
              <tr>
                <th className="p-2.5 font-medium">{STORE_SITE_TEXT.reviewCategory}</th>
                <th className="p-2.5 font-medium">{STORE_SITE_TEXT.reviewRating}</th>
                <th className="p-2.5 font-medium">{STORE_SITE_TEXT.reviewAuthor}</th>
                <th className="p-2.5 font-medium">내용</th>
                <th className="p-2.5 font-medium">구분</th>
                <th className="p-2.5 font-medium">{STORE_SITE_TEXT.reviewDate}</th>
                <th className="p-2.5 font-medium text-right">관리</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--admin-card-border)] text-[var(--admin-text-main)]">
              {reviews.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-[var(--admin-text-muted)]">
                    {STORE_SITE_TEXT.reviewEmpty}
                  </td>
                </tr>
              ) : (
                reviews.map((r) => (
                  <tr key={r.id} className="hover:bg-muted/20">
                    <td className="p-2.5 font-medium whitespace-nowrap">{r.productCategory || "-"}</td>
                    <td className="p-2.5 whitespace-nowrap">
                      <div className="flex items-center gap-0.5 text-amber-500">
                        <Star className="w-3 h-3 fill-amber-500" />
                        <span>{r.rating}</span>
                      </div>
                    </td>
                    <td className="p-2.5 font-mono whitespace-nowrap text-[var(--admin-text-muted)]">
                      {r.authorMasked}
                    </td>
                    <td className="p-2.5 max-w-xs truncate" title={r.body}>
                      {r.body}
                    </td>
                    <td className="p-2.5 whitespace-nowrap">
                      {r.isSample ? (
                        <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded bg-amber-500/10 text-amber-600 dark:text-amber-400">
                          {STORE_SITE_TEXT.reviewSampleBadge}
                        </span>
                      ) : r.source === "coway.com" ? (
                        <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                          {STORE_SITE_TEXT.reviewOfficialBadge}
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 text-[11px] rounded bg-muted text-[var(--admin-text-muted)]">
                          일반
                        </span>
                      )}
                    </td>
                    <td className="p-2.5 whitespace-nowrap text-[var(--admin-text-muted)]">
                      {formatReviewDate(r.createdAt)}
                    </td>
                    <td className="p-2.5 text-right whitespace-nowrap">
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        className="h-7 text-xs px-2"
                        onClick={() => setDeleteTarget(r)}
                        disabled={isSubmitting}
                      >
                        <Trash2 className="w-3 h-3 mr-1" />
                        {STORE_SITE_TEXT.deleteBtn}
                      </Button>
                    </td>
                  </tr>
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
