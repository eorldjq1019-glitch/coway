import React from "react";
import { ArrowLeft } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { CATEGORY_KEY } from "@/lib/i18n/categoryMapping";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Product } from "./types";
import { ConsultSentView } from "./ConsultSentView";
import { ConsultDialogFields } from "./ConsultDialogFields";
import { ConsultEntryChooser } from "./ConsultEntryChooser";
import { SelfQuoteSheet } from "./SelfQuoteSheet";
import type { ConsultFieldErrors } from "@/hooks/useConsultValidation";
import { getReferralCode } from "@/lib/referralCookie";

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
  nightConsent?: boolean;
  onNightConsentChange?: (night: boolean) => void;
  portalToken: string | null;
  copiedPortalLink: boolean;
  onCopyPortalLink: () => void;
  selectedProducts: Product[];
  term: string;
  formattedTotalMonthlyFee: string;
  bookingDateLabel: string;
  bookingTime: string;
  onSubmitConsultation: (e: React.FormEvent, extra?: { contactMode?: "call" | "no-call"; installCheck?: any; email?: string }) => void;
  isSubmitting: boolean;
  fieldErrors?: ConsultFieldErrors;
  onOpenBookingManage: () => void;
  onGoBack?: () => void;
  isDuplicate?: boolean;
  consultationId?: string;
  website: string;
  setWebsite: (website: string) => void;
}

export function ConsultDialog({
  open, onOpenChange, consultSent, bookingCancelled,
  customerName, onCustomerNameChange, customerPhone, onCustomerPhoneChange,
  referralCode, onReferralCodeChange, consentAgreed, onConsentAgreedChange,
  marketingConsent, onMarketingConsentChange, nightConsent, onNightConsentChange,
  portalToken, copiedPortalLink, onCopyPortalLink, selectedProducts, term,
  formattedTotalMonthlyFee, bookingDateLabel, bookingTime, onSubmitConsultation,
  isSubmitting, fieldErrors, onOpenBookingManage, onGoBack,
  isDuplicate, consultationId,
  website, setWebsite,
}: ConsultDialogProps) {
  const { t } = useI18n();
  const [selfQuoteOpen, setSelfQuoteOpen] = React.useState(false);
  const [contactMode, setContactMode] = React.useState<"call" | "no-call" | null>(null);

  React.useEffect(() => {
    if (open && !referralCode) {
      const code = getReferralCode();
      if (code) onReferralCodeChange(code);
    }
  }, [open, referralCode, onReferralCodeChange]);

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
            isDuplicate={isDuplicate}
            consultationId={consultationId}
            phone={customerPhone}
          />
        ) : (
          <>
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

            <div className="my-2">
              <ConsultEntryChooser
                onSelectCall={() => setContactMode("call")}
                onSelectNoCall={() => setContactMode("no-call")}
                onSelectSelfQuote={() => setSelfQuoteOpen(true)}
              />
            </div>
            <input type="text" name="website" tabIndex={-1} autoComplete="off" style={{ display: "none" }} aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} />

            <ConsultDialogFields
              customerName={customerName} onCustomerNameChange={onCustomerNameChange}
              customerPhone={customerPhone} onCustomerPhoneChange={onCustomerPhoneChange}
              referralCode={referralCode} onReferralCodeChange={onReferralCodeChange}
              consentAgreed={consentAgreed} onConsentAgreedChange={onConsentAgreedChange}
              marketingConsent={marketingConsent} onMarketingConsentChange={onMarketingConsentChange}
              nightConsent={nightConsent} onNightConsentChange={onNightConsentChange}
              isSubmitting={isSubmitting} fieldErrors={fieldErrors}
              onSubmitConsultation={(e) => onSubmitConsultation(e, { contactMode: contactMode ?? "call" })}
            />
            <div className="text-right text-[11px] text-slate-400 mt-1">
              <a href="/privacy" target="_blank" rel="noopener noreferrer" className="underline hover:text-primary">개인정보처리방침 [전문 보기]</a>
            </div>
          </>
        )}
        <SelfQuoteSheet
          isOpen={selfQuoteOpen}
          onClose={() => setSelfQuoteOpen(false)}
          items={selectedProducts.map((p) => ({ productId: p.id, name: p.name, monthlyFee: p.monthlyFee }))}
          monthlyTotal={parseInt(formattedTotalMonthlyFee.replace(/[^0-9]/g, ""), 10) || 0}
        />
      </DialogContent>
    </Dialog>
  );
}
export default ConsultDialog;
