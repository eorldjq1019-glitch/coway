import React from "react";
import { useI18n } from "@/lib/i18n/useI18n";
import { Product } from "./types";
import { PlanShareDialog } from "./PlanShareDialog";
import { BookingDialog } from "./BookingDialog";
import { ConsultDialog } from "./ConsultDialog";
import { OtherHomeModals } from "./OtherHomeModals";

interface HomeDialogHubProps {
  dlg: any;
  plan: any;
  nav?: any;
  products: Product[];
  summaryTabs?: any[];
  summaryProducts?: Product[];
  bookingDateLabel: string;
  onBackToCart?: () => void;
}

export function HomeDialogHub({
  dlg,
  plan,
  products,
  bookingDateLabel,
  onBackToCart,
}: HomeDialogHubProps) {
  const { t } = useI18n();
  const [nightConsent, setNightConsent] = React.useState(false);

  const handleSubmitConsultation = React.useCallback(
    (e: React.FormEvent, extra?: any) => {
      const origMutate = dlg.createConsultation?.mutate;
      if (typeof origMutate === "function") {
        dlg.createConsultation.mutate = (input: any, options: any) => {
          dlg.createConsultation.mutate = origMutate;
          return origMutate({ ...input, nightConsent }, options);
        };
      }
      try {
        dlg.submitConsultation(e, extra);
      } finally {
        if (typeof origMutate === "function") {
          dlg.createConsultation.mutate = origMutate;
        }
      }
    },
    [dlg, nightConsent]
  );

  return (
    <>
      <PlanShareDialog
        open={dlg.shareOpen}
        onOpenChange={dlg.setShareOpen}
        shareText={dlg.shareText}
        selectedProducts={plan.selectedProducts}
        term={plan.term}
        formattedTotalMonthlyFee={plan.formattedTotalMonthlyFee}
        planShareUrl={dlg.planShareUrl}
        shortLinkExpiry={dlg.shortLinkExpiry}
        onShareToKakao={dlg.shareToKakao}
        onCopyShareLink={dlg.copyShareLink}
        isPending={dlg.createShortLink.isPending}
        shareFeedback={dlg.shareFeedback}
      />

      <BookingDialog
        open={dlg.bookingOpen}
        onOpenChange={dlg.setBookingOpen}
        bookingPurpose={dlg.bookingPurpose}
        selectedProducts={plan.selectedProducts}
        formattedTotalMonthlyFee={plan.formattedTotalMonthlyFee}
        bookingDate={dlg.bookingDate}
        onSelectBookingDate={dlg.setBookingDate}
        bookingDateLabel={bookingDateLabel}
        bookingTime={dlg.bookingTime}
        onSelectBookingTime={dlg.setBookingTime}
        onConfirmBooking={() => {
          dlg.setBookingOpen(false);
          if (dlg.bookingPurpose === "reschedule") {
            dlg.setBookingManageNotice(t("dialog.bookingManage.timeChangedNotice"));
            dlg.setBookingManageOpen(true);
          } else {
            dlg.setConsultOpen(true);
          }
        }}
        onGoBack={() => {
          dlg.setBookingOpen(false);
          if (onBackToCart) onBackToCart();
        }}
      />

      <ConsultDialog
        open={dlg.consultOpen}
        onOpenChange={dlg.setConsultOpen}
        consultSent={dlg.consultSent}
        bookingCancelled={dlg.bookingCancelled}
        customerName={dlg.customerName}
        onCustomerNameChange={dlg.setCustomerName}
        customerPhone={dlg.customerPhone}
        onCustomerPhoneChange={dlg.setCustomerPhone}
        referralCode={dlg.referralCode}
        onReferralCodeChange={dlg.setReferralCode}
        consentAgreed={dlg.consentAgreed}
        onConsentAgreedChange={dlg.setConsentAgreed}
        marketingConsent={dlg.marketingConsent}
        onMarketingConsentChange={dlg.setMarketingConsent}
        nightConsent={dlg.nightConsent !== undefined ? dlg.nightConsent : nightConsent}
        onNightConsentChange={dlg.setNightConsent || setNightConsent}
        portalToken={dlg.portalToken}
        copiedPortalLink={dlg.copiedPortalLink}
        onCopyPortalLink={dlg.copyPortalLink}
        isDuplicate={dlg.isDuplicate}
        consultationId={dlg.consultationId}
        selectedProducts={plan.selectedProducts}
        term={plan.term}
        formattedTotalMonthlyFee={plan.formattedTotalMonthlyFee}
        bookingDateLabel={bookingDateLabel}
        bookingTime={dlg.bookingTime}
        onSubmitConsultation={handleSubmitConsultation}
        isSubmitting={dlg.createConsultation.isPending}
        onOpenBookingManage={() => { dlg.setConsultOpen(false); dlg.setBookingManageOpen(true); }}
        onGoBack={() => { dlg.setConsultOpen(false); dlg.setBookingPurpose("initial"); dlg.setBookingOpen(true); }}
        website={dlg.website}
        setWebsite={dlg.setWebsite}
      />

      <OtherHomeModals
        mobileGuideOpen={false}
        onMobileGuideOpenChange={dlg.setMobileGuideOpen}
        onCloseMobileGuide={() => dlg.setMobileGuideOpen(false)}
        resumePlanOpen={false}
        onResumePlanOpenChange={plan.setResumePlanOpen}
        savedPlan={plan.savedPlan}
        products={products}
        onResumeSavedPlan={() => plan.setResumePlanOpen(false)}
        onDiscardSavedPlan={() => { window.localStorage.removeItem("rental-home-plan"); plan.setSavedPlan(null); plan.setResumePlanOpen(false); }}
        recommendedPlanOpen={dlg.recommendedPlanOpen}
        onRecommendedPlanOpenChange={dlg.setRecommendedPlanOpen}
        selectedProducts={plan.selectedProducts}
        term={plan.term}
        formattedTotalMonthlyFee={plan.formattedTotalMonthlyFee}
        onStartNewPlan={() => { plan.setSelectedIds([]); dlg.setRecommendedPlanOpen(false); dlg.setExpiredShareOpen(false); }}
        expiredShareOpen={dlg.expiredShareOpen}
        onExpiredShareOpenChange={dlg.setExpiredShareOpen}
        bookingManageOpen={dlg.bookingManageOpen}
        onBookingManageOpenChange={dlg.setBookingManageOpen}
        bookingManageNotice={dlg.bookingManageNotice}
        bookingDateLabel={bookingDateLabel}
        bookingTime={dlg.bookingTime}
        onOpenReschedule={() => { dlg.setBookingPurpose("reschedule"); dlg.setBookingManageOpen(false); dlg.setBookingOpen(true); }}
        onOpenCancelConfirm={() => { dlg.setBookingManageOpen(false); dlg.setBookingCancelConfirmOpen(true); }}
        bookingCancelConfirmOpen={dlg.bookingCancelConfirmOpen}
        onBookingCancelConfirmOpenChange={dlg.setBookingCancelConfirmOpen}
        onConfirmCancelBooking={() => { dlg.setBookingCancelled(true); dlg.setBookingCancelConfirmOpen(false); dlg.setConsultSent(true); dlg.setConsultOpen(true); }}
      />
    </>
  );
}
