import React from "react";
import { toast } from "sonner";
import { CheckCircle, EyeOff, Eye, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import type { StoreReview } from "@shared/storeTypes";
import { STORE_SITE_TEXT } from "@/lib/storeSiteAdminTexts";

interface ReviewModerateButtonsProps {
  review: StoreReview;
  onChanged?: () => void;
}

export function ReviewModerateButtons({ review, onChanged }: ReviewModerateButtonsProps) {
  const utils = trpc.useUtils();
  const moderateMutation = trpc.storeAdmin.reviewModerate.useMutation({
    onSuccess: () => {
      toast.success(STORE_SITE_TEXT.reviewModerateSuccess);
      utils.storeAdmin.reviewList.invalidate();
      if (onChanged) onChanged();
    },
    onError: (err) => toast.error(err.message || STORE_SITE_TEXT.actionFailed),
  });

  const isPendingMutation = moderateMutation.isPending;
  const isCoway = review.source === "coway.com";
  const isPendingReview = review.moderation === "pending" || (!isCoway && review.visible === false && !review.moderation);
  const isVisible = review.visible === true;
  const isHidden = !isPendingReview && (review.visible === false || review.moderation === "hidden");

  return (
    <div className="flex items-center justify-end gap-1">
      {isPendingReview && !isCoway && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7 text-xs px-2 text-emerald-600 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
          onClick={() => moderateMutation.mutate({ id: review.id, action: "approve" })}
          disabled={isPendingMutation}
        >
          <CheckCircle className="w-3 h-3 mr-1" />
          {STORE_SITE_TEXT.reviewActionApprove}
        </Button>
      )}
      {isVisible && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7 text-xs px-2 text-amber-600 dark:text-amber-400 border-amber-300 dark:border-amber-800 hover:bg-amber-50 dark:hover:bg-amber-950/40"
          onClick={() => moderateMutation.mutate({ id: review.id, action: "hide" })}
          disabled={isPendingMutation}
        >
          <EyeOff className="w-3 h-3 mr-1" />
          {STORE_SITE_TEXT.reviewActionHide}
        </Button>
      )}
      {isHidden && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7 text-xs px-2 text-sky-600 dark:text-sky-400 border-sky-300 dark:border-sky-800 hover:bg-sky-50 dark:hover:bg-sky-950/40"
          onClick={() => moderateMutation.mutate({ id: review.id, action: "show" })}
          disabled={isPendingMutation}
        >
          <Eye className="w-3 h-3 mr-1" />
          {STORE_SITE_TEXT.reviewActionShow}
        </Button>
      )}
    </div>
  );
}

export function ReviewTableRow({
  review,
  onDelete,
  isSubmitting,
}: {
  review: StoreReview;
  onDelete: (r: StoreReview) => void;
  isSubmitting: boolean;
}) {
  const isCoway = review.source === "coway.com";
  const isPending = review.moderation === "pending" || (!isCoway && review.visible === false && !review.moderation);
  const isApproved = review.visible === true;

  const dateStr = review.createdAt
    ? new Date(review.createdAt).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" })
    : "-";

  return (
    <tr className="hover:bg-muted/20">
      <td className="p-2.5 font-medium whitespace-nowrap">{review.productCategory || "-"}</td>
      <td className="p-2.5 whitespace-nowrap">
        <div className="flex items-center gap-0.5 text-amber-500">
          <Star className="w-3 h-3 fill-amber-500" />
          <span>{review.rating}</span>
        </div>
      </td>
      <td className="p-2.5 font-mono whitespace-nowrap text-[var(--admin-text-muted)]">{review.authorMasked}</td>
      <td className="p-2.5 max-w-xs truncate" title={review.body}>{review.body}</td>
      <td className="p-2.5 whitespace-nowrap">
        {isPending && !isCoway ? (
          <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded bg-amber-500/10 text-amber-600 dark:text-amber-400">
            {STORE_SITE_TEXT.reviewStatusBadgePending}
          </span>
        ) : isApproved ? (
          <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            {STORE_SITE_TEXT.reviewStatusBadgeApproved}
          </span>
        ) : (
          <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded bg-zinc-500/10 text-zinc-600 dark:text-zinc-400">
            {STORE_SITE_TEXT.reviewStatusBadgeHidden}
          </span>
        )}
      </td>
      <td className="p-2.5 whitespace-nowrap">
        {review.isSample ? (
          <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded bg-amber-500/10 text-amber-600 dark:text-amber-400">
            {STORE_SITE_TEXT.reviewSampleBadge}
          </span>
        ) : isCoway ? (
          <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            {STORE_SITE_TEXT.reviewOfficialBadge}
          </span>
        ) : (
          <span className="px-1.5 py-0.5 text-[11px] rounded bg-muted text-[var(--admin-text-muted)]">일반</span>
        )}
      </td>
      <td className="p-2.5 whitespace-nowrap text-[var(--admin-text-muted)]">{dateStr}</td>
      <td className="p-2.5 text-right whitespace-nowrap">
        <div className="flex items-center justify-end gap-1.5">
          <ReviewModerateButtons review={review} />
          <Button
            type="button"
            variant="destructive"
            size="sm"
            className="h-7 text-xs px-2"
            onClick={() => onDelete(review)}
            disabled={isSubmitting}
          >
            <Trash2 className="w-3 h-3 mr-1" />
            {STORE_SITE_TEXT.deleteBtn}
          </Button>
        </div>
      </td>
    </tr>
  );
}

export default ReviewModerateButtons;
