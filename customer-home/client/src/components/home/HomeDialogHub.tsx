import React from "react";
import { Product } from "./types";
import { PlanSummaryDialog } from "./PlanSummaryDialog";
import { PlanShareDialog } from "./PlanShareDialog";
import { BookingDialog } from "./BookingDialog";
import { ConsultDialog } from "./ConsultDialog";
import { OtherHomeModals } from "./OtherHomeModals";

interface HomeDialogHubProps {
  dlg: any;
  plan: any;
  nav: any;
  products: Product[];
  summaryTabs: any[];
  summaryProducts: Product[];
  bookingDateLabel: string;
}

export function HomeDialogHub({
  dlg,
  plan,
  products,
  summaryTabs,
  summaryProducts,
  bookingDateLabel,
}: HomeDialogHubProps) {
  return (
    <>
      <PlanSummaryDialog
        open={dlg.summaryOpen}
        onOpenChange={dlg.setSummaryOpen}
        summaryTabs={summaryTabs}
        summaryRoom={dlg.summaryRoom}
        onSelectSummaryRoom={dlg.setSummaryRoom}
        summaryProducts={summaryProducts}
        selectedProducts={plan.selectedProducts}
        selectedIds={plan.selectedIds}
        term={plan.term}
        budget={plan.budget}
        formattedTotalMonthlyFee={plan.formattedTotalMonthlyFee}
        budgetFit={plan.budgetFit}
        products={products}
        onRemoveProduct={(id) => plan.setSelectedIds(plan.selectedIds.filter((i: string) => i !== id))}
        onApplyRecommendation={(rec) => { plan.setSelectedIds(rec.productIds); plan.setTerm(rec.term); plan.setBudget(rec.budget); }}
        onOpenShareDialog={() => { dlg.setSummaryOpen(false); dlg.setShareOpen(true); }}
        onClearPlan={() => { plan.setSelectedIds([]); dlg.setSummaryOpen(false); }}
        onProceedToBooking={() => { dlg.setBookingPurpose("initial"); dlg.setSummaryOpen(false); dlg.setBookingOpen(true); }}
      />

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
            dlg.setBookingManageNotice("예약 통화 시간이 변경되었어요.");
            dlg.setBookingManageOpen(true);
          } else {
            dlg.setConsultOpen(true);
          }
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
        portalToken={dlg.portalToken}
        copiedPortalLink={dlg.copiedPortalLink}
        onCopyPortalLink={dlg.copyPortalLink}
        selectedProducts={plan.selectedProducts}
        term={plan.term}
        formattedTotalMonthlyFee={plan.formattedTotalMonthlyFee}
        bookingDateLabel={bookingDateLabel}
        bookingTime={dlg.bookingTime}
        onSubmitConsultation={dlg.submitConsultation}
        isSubmitting={dlg.createConsultation.isPending}
        onOpenBookingManage={() => { dlg.setConsultOpen(false); dlg.setBookingManageOpen(true); }}
      />

      <OtherHomeModals
        mobileGuideOpen={dlg.mobileGuideOpen}
        onMobileGuideOpenChange={dlg.setMobileGuideOpen}
        onCloseMobileGuide={() => { window.localStorage.setItem("rental-tour-mobile-guide", "seen"); dlg.setMobileGuideOpen(false); }}
        resumePlanOpen={plan.resumePlanOpen}
        onResumePlanOpenChange={plan.setResumePlanOpen}
        savedPlan={plan.savedPlan}
        products={products}
        onResumeSavedPlan={() => {
          if (plan.savedPlan) {
            plan.setSelectedIds(plan.savedPlan.productIds);
            plan.setTerm(plan.savedPlan.term);
            plan.setBudget(plan.savedPlan.budget);
          }
          plan.setResumePlanOpen(false);
        }}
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
