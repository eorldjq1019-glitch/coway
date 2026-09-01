import React from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { CATEGORY_KEY } from "@/lib/i18n/categoryMapping";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Product, SHARE_BRAND_MESSAGE } from "./types";

interface PlanShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shareText: string;
  selectedProducts: Product[];
  term: string;
  formattedTotalMonthlyFee: string;
  planShareUrl: string;
  shortLinkExpiry: Date | null;
  onShareToKakao: () => void;
  onCopyShareLink: () => void;
  isPending: boolean;
  shareFeedback: string | null;
}

export function PlanShareDialog({
  open,
  onOpenChange,
  shareText,
  selectedProducts,
  term,
  formattedTotalMonthlyFee,
  planShareUrl,
  shortLinkExpiry,
  onShareToKakao,
  onCopyShareLink,
  isPending,
  shareFeedback,
}: PlanShareDialogProps) {
  const { t } = useI18n();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="consult-dialog plan-share-dialog">
        <DialogHeader className="consult-title">
          <p>{t("dialog.share.eyebrow")}</p>
          <DialogTitle>
            {t("dialog.share.titleLine1")}<br />{t("dialog.share.titleLine2")}
          </DialogTitle>
          <DialogDescription>
            {t("dialog.share.subDesc")}
          </DialogDescription>
        </DialogHeader>

        <div className="kakao-preview-card">
          <span className="preview-brand">{t("dialog.share.previewBrand")}</span>
          <b>{t("dialog.share.previewTitleLine1")}<br />{t("dialog.share.previewTitleLine2")}</b>
          <p>{shareText}</p>
          <small>{SHARE_BRAND_MESSAGE}</small>
        </div>

        <div className="share-plan-preview">
          <span><small>{t("dialog.share.selectedProductsLabel")}</small><b>{selectedProducts.map((p) => t(`product.category.${CATEGORY_KEY[p.category] ?? p.category}`, { defaultValue: p.category })).join(" · ")}</b></span>
          <span><small>{t("dialog.share.termMonthlyFeeLabel")}</small><b>{t("dialog.share.termMonthlyFeeVal", { term, fee: formattedTotalMonthlyFee })}</b></span>
        </div>

        <label className="share-link-field">
          <span>{t("dialog.share.shortLinkNotice")}</span>
          <input readOnly value={planShareUrl || t("dialog.share.linkPreparing")} aria-label={t("a11y.share.linkInput")} />
        </label>

        {shortLinkExpiry && (
          <p className="share-expiry">
            {t("dialog.share.linkExpiryNotice", { date: shortLinkExpiry.toLocaleDateString("ko-KR", { month: "long", day: "numeric" }) })}
          </p>
        )}

        <div className="share-actions">
          <button className="share-kakao-button" onClick={onShareToKakao} disabled={isPending}>
            <Share2 size={17} /> {t("dialog.share.shareKakao")}
          </button>
          <button className="share-copy-button" onClick={onCopyShareLink} disabled={isPending}>
            <Copy size={16} /> {t("dialog.share.copyLink")}
          </button>
        </div>

        {shareFeedback && (
          <p className="share-feedback" role="status">
            <Check size={14} /> {shareFeedback}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
