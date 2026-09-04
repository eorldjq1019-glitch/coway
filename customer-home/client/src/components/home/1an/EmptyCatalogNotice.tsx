import React from "react";
import { PackageOpen, AlertCircle, RefreshCw, MessageSquare, PhoneOff } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { Button } from "@/components/ui/button";
import { pickRandomProductImages } from "@/lib/randomProductImage";
import { imageUrl } from "@/lib/productImageUrl";

export interface EmptyCatalogNoticeProps {
  status?: "loading" | "ready" | "empty" | "error";
  categoryName?: string;
  onRetry?: () => void;
  onOpenConsult?: () => void;
  onOpenNoCall?: () => void;
}

export function EmptyCatalogNotice({
  status = "empty",
  categoryName,
  onRetry,
  onOpenConsult,
  onOpenNoCall,
}: EmptyCatalogNoticeProps) {
  const { t } = useI18n();
  const decoImages = pickRandomProductImages(categoryName || "purifier", 3, { size: "thumb" });

  if (status === "loading") {
    return (
      <div className="empty-catalog-skeleton p-6 flex flex-col items-center justify-center text-center space-y-4 py-12" role="status" aria-busy="true">
        <div className="w-16 h-16 rounded-2xl bg-muted/60 animate-pulse flex items-center justify-center" />
        <div className="space-y-2 w-full max-w-xs">
          <div className="h-4 bg-muted/60 rounded animate-pulse w-3/4 mx-auto" />
          <div className="h-3 bg-muted/40 rounded animate-pulse w-1/2 mx-auto" />
        </div>
        <div className="text-xs text-muted-foreground pt-2">
          {t("catalog.empty.loading")}
        </div>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="empty-catalog-error p-6 flex flex-col items-center justify-center text-center space-y-4 py-10" role="alert">
        <div className="w-14 h-14 rounded-full bg-destructive/10 text-destructive flex items-center justify-center">
          <AlertCircle size={28} />
        </div>
        <div className="space-y-1">
          <div className="text-sm font-bold text-foreground">
            {t("catalog.empty.error")}
          </div>
          <div className="text-xs text-muted-foreground">
            {t("catalog.empty.desc")}
          </div>
        </div>
        {onRetry && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRetry}
            className="gap-1.5 text-xs font-semibold"
          >
            <RefreshCw size={14} />
            <span>{t("catalog.empty.retry")}</span>
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="empty-catalog-notice p-6 flex flex-col items-center justify-center text-center space-y-4 py-8" data-testid="empty-catalog-notice">
      {decoImages.length > 0 ? (
        <div className="flex items-center justify-center gap-2 py-1">
          {decoImages.map((img, idx) => (
            <div
              key={idx}
              className="w-12 h-12 rounded-xl bg-card border border-border/60 p-1 flex items-center justify-center shadow-sm"
            >
              <img
                src={imageUrl(img.thumb)}
                alt={`${img.productName} ${img.colorName}`}
                width={40}
                height={40}
                loading="lazy"
                style={{ aspectRatio: "1/1", objectFit: "contain" }}
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="w-16 h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shadow-sm">
          <PackageOpen size={32} />
        </div>
      )}

      <div className="space-y-1.5 max-w-xs">
        <div className="text-base font-bold text-foreground" data-testid="empty-notice-title">
          {categoryName ? `${categoryName} ${t("catalog.empty.title")}` : t("catalog.empty.title")}
        </div>
        <div className="text-xs text-muted-foreground leading-relaxed">
          {t("catalog.empty.desc")}
        </div>
      </div>

      <div className="w-full max-w-xs space-y-2 pt-2">
        <Button
          type="button"
          size="sm"
          className="w-full text-xs font-bold gap-2 py-2.5 bg-primary text-primary-foreground hover:bg-primary/90"
          onClick={onOpenConsult}
          data-testid="empty-notice-consult-btn"
        >
          <MessageSquare size={15} />
          <span>{t("catalog.empty.consultBtn")}</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full text-xs font-semibold gap-2 py-2 border-primary/20 text-foreground hover:bg-primary/5"
          onClick={onOpenNoCall || onOpenConsult}
          data-testid="empty-notice-nocall-btn"
        >
          <PhoneOff size={14} className="text-primary" />
          <span>{t("catalog.empty.noCallBtn")}</span>
        </Button>
      </div>
    </div>
  );
}

export default EmptyCatalogNotice;
