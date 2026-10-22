import React from "react";
import { ArrowRight, Check, CircleCheck, Copy, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { CATEGORY_KEY } from "@/lib/i18n/categoryMapping";
import { DialogClose, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Product } from "./types";

interface ConsultSentViewProps {
  bookingCancelled: boolean;
  bookingDateLabel: string;
  bookingTime: string;
  customerName: string;
  selectedProducts: Product[];
  term: string;
  formattedTotalMonthlyFee: string;
  portalToken?: string | null;
  copiedPortalLink: boolean;
  onCopyPortalLink: () => void;
  onOpenBookingManage: () => void;
  isDuplicate?: boolean;
  onResendSms?: () => void;
  consultationId?: string;
  phone?: string;
}

export function ConsultSentView({
  bookingCancelled,
  bookingDateLabel,
  bookingTime,
  customerName,
  selectedProducts,
  term,
  formattedTotalMonthlyFee,
  portalToken,
  copiedPortalLink,
  onCopyPortalLink,
  onOpenBookingManage,
  isDuplicate = false,
}: ConsultSentViewProps) {
  const { t } = useI18n();

  if (bookingCancelled) {
    return (
      <div className="sent-state">
        <div className="sent-check cancelled"><X size={29} /></div>
        <DialogTitle>{t("dialog.sent.cancelledTitle")}</DialogTitle>
        <DialogDescription>
          {t("dialog.sent.cancelledDesc")}
        </DialogDescription>
        <div className="booking-confirm cancelled">
          <small>{t("dialog.sent.cancelledTag")}</small>
          <b>{bookingDateLabel} · {bookingTime}</b>
        </div>
        <DialogClose asChild>
          <button className="dialog-primary">
            {t("dialog.sent.continueTour")} <ArrowRight size={17} />
          </button>
        </DialogClose>
      </div>
    );
  }

  return (
    <div className="sent-state">
      <div className="sent-check"><CircleCheck size={29} /></div>
      <DialogTitle>{isDuplicate ? t("dialog.sent.duplicateTitle") : t("dialog.sent.readyTitle")}</DialogTitle>
      <DialogDescription>
        {isDuplicate ? (
          t("dialog.sent.duplicateDesc")
        ) : (
          <>
            <b>{customerName}</b>{t("dialog.sent.readyDescSuffix", { count: selectedProducts.length })}
          </>
        )}
      </DialogDescription>
      <div className="request-card">
        <span>{selectedProducts.map((p) => t(`product.category.${CATEGORY_KEY[p.category] ?? p.category}`, { defaultValue: p.category })).join(" · ")}</span>
        <i />
        <span>{term}</span>
        <i />
        <span>{t("dialog.sent.totalMonthlyFee", { fee: formattedTotalMonthlyFee })}</span>
      </div>
      <div className="booking-confirm">
        <small>{t("dialog.sent.bookingTimeTag")}</small>
        <b>{bookingDateLabel} · {bookingTime}</b>
      </div>

      {!isDuplicate && portalToken && (
        <div style={{ marginTop: "10px", padding: "12px", background: "var(--muted)", border: "1px solid var(--border)", textAlign: "left" }}>
          <small style={{ display: "block", color: "var(--foreground)", fontSize: "9px", fontWeight: 600, marginBottom: "5px" }}>
            {t("dialog.sent.portalLinkNotice")}
          </small>
          <div style={{ display: "flex", gap: "6px" }}>
            <input
              readOnly
              value={`${window.location.origin}/my-consultation/${portalToken}`}
              style={{ flex: 1, padding: "5px 8px", fontSize: "10px", background: "var(--card)", color: "var(--foreground)", border: "1px solid var(--border)" }}
            />
            <button
              type="button"
              onClick={onCopyPortalLink}
              style={{ padding: "5px 10px", fontSize: "10px", background: "var(--primary)", color: "var(--primary-foreground)", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}
            >
              {copiedPortalLink ? <Check size={12} /> : <Copy size={12} />}
              {copiedPortalLink ? t("dialog.sent.copied") : t("dialog.sent.copy")}
            </button>
          </div>
        </div>
      )}

      <div className="sent-actions">
        {!isDuplicate && (
          <button type="button" className="booking-manage-launch" onClick={onOpenBookingManage}>
            {t("dialog.sent.manageBooking")} <ArrowRight size={14} />
          </button>
        )}
        <DialogClose asChild>
          <button className="dialog-primary">
            {t("dialog.sent.continueTour")} <ArrowRight size={17} />
          </button>
        </DialogClose>
      </div>
    </div>
  );
}
