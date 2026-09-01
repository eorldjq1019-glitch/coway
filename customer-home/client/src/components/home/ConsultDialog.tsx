import React from "react";
import { ArrowRight, ArrowLeft, PhoneCall, User, Gift } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { CATEGORY_KEY } from "@/lib/i18n/categoryMapping";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Product } from "./types";
import { ConsultSentView } from "./ConsultSentView";

interface ConsultDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  consultSent: boolean;
  bookingCancelled: boolean;
  customerName: string;
  onCustomerNameChange: (name: string) => void;
  customerPhone: string;
  onCustomerPhoneChange: (phone: string) => void;
  referralCode: string;
  onReferralCodeChange: (code: string) => void;
  consentAgreed: boolean;
  onConsentAgreedChange: (agreed: boolean) => void;
  marketingConsent: boolean;
  onMarketingConsentChange: (marketing: boolean) => void;
  portalToken: string | null;
  copiedPortalLink: boolean;
  onCopyPortalLink: () => void;
  selectedProducts: Product[];
  term: string;
  formattedTotalMonthlyFee: string;
  bookingDateLabel: string;
  bookingTime: string;
  onSubmitConsultation: (e: React.FormEvent) => void;
  isSubmitting: boolean;
  onOpenBookingManage: () => void;
  onGoBack?: () => void;
}

export function ConsultDialog({
  open,
  onOpenChange,
  consultSent,
  bookingCancelled,
  customerName,
  onCustomerNameChange,
  customerPhone,
  onCustomerPhoneChange,
  referralCode,
  onReferralCodeChange,
  consentAgreed,
  onConsentAgreedChange,
  marketingConsent,
  onMarketingConsentChange,
  portalToken,
  copiedPortalLink,
  onCopyPortalLink,
  selectedProducts,
  term,
  formattedTotalMonthlyFee,
  bookingDateLabel,
  bookingTime,
  onSubmitConsultation,
  isSubmitting,
  onOpenBookingManage,
  onGoBack,
}: ConsultDialogProps) {
  const { t } = useI18n();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="consult-dialog modern-dark-dialog" showCloseButton={!consultSent}>
        {consultSent ? (
          <ConsultSentView
            bookingCancelled={bookingCancelled}
            bookingDateLabel={bookingDateLabel}
            bookingTime={bookingTime}
            customerName={customerName}
            selectedProducts={selectedProducts}
            term={term}
            formattedTotalMonthlyFee={formattedTotalMonthlyFee}
            portalToken={portalToken}
            copiedPortalLink={copiedPortalLink}
            onCopyPortalLink={onCopyPortalLink}
            onOpenBookingManage={onOpenBookingManage}
          />
        ) : (
          <>
            {/* STEP 2 뒤로가기 버튼 */}
            {onGoBack && (
              <button
                type="button"
                className="dialog-back-btn"
                onClick={onGoBack}
                aria-label={t("a11y.consult.prevStep")}
              >
                <ArrowLeft size={14} />
                <span>{t("dialog.consult.backToStep1")}</span>
              </button>
            )}
            <DialogHeader className="consult-title">
              <p className="dialog-eyebrow">{t("dialog.consult.eyebrow")}</p>
              <DialogTitle className="dialog-main-title">
                {t("dialog.consult.titleLine1")}<br />{t("dialog.consult.titleLine2")}
              </DialogTitle>
              <DialogDescription className="dialog-sub-desc">
                {t("dialog.consult.subDesc")}
              </DialogDescription>
            </DialogHeader>

            {/* 플랜 요약 스트립 */}
            <div className="request-card-dark">
              <div className="request-meta-row">
                <span className="request-cat-list">{selectedProducts.map((p) => t(`product.category.${CATEGORY_KEY[p.category] ?? p.category}`, { defaultValue: p.category })).join(" · ")}</span>
                <span className="request-term-badge">{t("dialog.consult.termYears", { term })}</span>
              </div>
              <div className="request-fee-row">
                <span className="request-fee-label">{t("dialog.consult.monthlyFeeLabel")}</span>
                <b className="request-fee-val">{t("product.monthlyFeeFrom", { fee: formattedTotalMonthlyFee })}</b>
              </div>
            </div>

            <div className="booking-confirm-dark">
              <span className="confirm-label">{t("dialog.consult.bookingTimeLabel")}</span>
              <b className="confirm-val">{bookingDateLabel} · {bookingTime}</b>
            </div>

            <form className="consult-form-dark" onSubmit={onSubmitConsultation}>
              <div className="input-group-dark">
                <label>
                  <span>{t("dialog.consult.nameLabel")}</span>
                  <div className="input-icon-wrap">
                    <User size={15} />
                    <input
                      type="text"
                      placeholder={t("dialog.consult.namePlaceholder")}
                      required
                      value={customerName}
                      onChange={(e) => onCustomerNameChange(e.target.value)}
                    />
                  </div>
                </label>
              </div>

              <div className="input-group-dark">
                <label>
                  <span>{t("dialog.consult.phoneLabel")}</span>
                  <div className="input-icon-wrap">
                    <PhoneCall size={15} />
                    <input
                      type="tel"
                      placeholder={t("dialog.consult.phonePlaceholder")}
                      required
                      value={customerPhone}
                      onChange={(e) => onCustomerPhoneChange(e.target.value)}
                    />
                  </div>
                </label>
              </div>

              <div className="input-group-dark">
                <label>
                  <span>{t("dialog.consult.referralLabel")}</span>
                  <div className="input-icon-wrap">
                    <Gift size={15} />
                    <input
                      type="text"
                      placeholder={t("dialog.consult.referralPlaceholder")}
                      value={referralCode}
                      onChange={(e) => onReferralCodeChange(e.target.value)}
                    />
                  </div>
                </label>
              </div>

              {/* 약관 동의 */}
              <div className="consent-box-dark">
                <label className="consent-line-dark main-consent">
                  <input
                    type="checkbox"
                    required
                    checked={consentAgreed}
                    onChange={(e) => onConsentAgreedChange(e.target.checked)}
                  />
                  <span>{t("legal.consent.required")}</span>
                </label>

                <label className="consent-line-dark sub-consent">
                  <input
                    type="checkbox"
                    checked={marketingConsent}
                    onChange={(e) => onMarketingConsentChange(e.target.checked)}
                  />
                  <span>{t("legal.consent.marketing")}</span>
                </label>
              </div>

              <p className="consult-governing-law">{t("legal.governingLaw")}</p>

              <button
                type="submit"
                className="dialog-primary-cta"
                disabled={isSubmitting || !consentAgreed}
              >
                <span>{isSubmitting ? t("dialog.consult.submitting") : t("dialog.consult.submitBtn")}</span>
                <ArrowRight size={16} />
              </button>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
