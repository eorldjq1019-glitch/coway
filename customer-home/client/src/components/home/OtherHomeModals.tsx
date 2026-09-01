import React from "react";
import { ArrowRight, Check, CircleCheck, Sparkles, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useI18n } from "@/lib/i18n/useI18n";
import { CATEGORY_KEY } from "@/lib/i18n/categoryMapping";
import { Product, SHARE_BRAND_MESSAGE } from "./types";
import type { StoredRentalPlan } from "@/lib/planStorage";

interface OtherHomeModalsProps {
  mobileGuideOpen: boolean;
  onMobileGuideOpenChange: (open: boolean) => void;
  onCloseMobileGuide: () => void;
  resumePlanOpen: boolean;
  onResumePlanOpenChange: (open: boolean) => void;
  savedPlan: StoredRentalPlan | null;
  products: Product[];
  onResumeSavedPlan: () => void;
  onDiscardSavedPlan: () => void;
  recommendedPlanOpen: boolean;
  onRecommendedPlanOpenChange: (open: boolean) => void;
  selectedProducts: Product[];
  term: string;
  formattedTotalMonthlyFee: string;
  onStartNewPlan: () => void;
  expiredShareOpen: boolean;
  onExpiredShareOpenChange: (open: boolean) => void;
  bookingManageOpen: boolean;
  onBookingManageOpenChange: (open: boolean) => void;
  bookingManageNotice: string | null;
  bookingDateLabel: string;
  bookingTime: string;
  onOpenReschedule: () => void;
  onOpenCancelConfirm: () => void;
  bookingCancelConfirmOpen: boolean;
  onBookingCancelConfirmOpenChange: (open: boolean) => void;
  onConfirmCancelBooking: () => void;
}

export function OtherHomeModals({
  mobileGuideOpen,
  onMobileGuideOpenChange,
  onCloseMobileGuide,
  resumePlanOpen,
  onResumePlanOpenChange,
  savedPlan,
  products,
  onResumeSavedPlan,
  onDiscardSavedPlan,
  recommendedPlanOpen,
  onRecommendedPlanOpenChange,
  selectedProducts,
  term,
  formattedTotalMonthlyFee,
  onStartNewPlan,
  expiredShareOpen,
  onExpiredShareOpenChange,
  bookingManageOpen,
  onBookingManageOpenChange,
  bookingManageNotice,
  bookingDateLabel,
  bookingTime,
  onOpenReschedule,
  onOpenCancelConfirm,
  bookingCancelConfirmOpen,
  onBookingCancelConfirmOpenChange,
  onConfirmCancelBooking,
}: OtherHomeModalsProps) {
  const { t } = useI18n();
  return (
    <>
      {/* 1. Mobile Guide Dialog */}
      <Dialog open={mobileGuideOpen} onOpenChange={onMobileGuideOpenChange}>
        <DialogContent className="consult-dialog mobile-guide-dialog">
          <DialogHeader>
            <p>OUR HOME TOUR</p>
            <DialogTitle>{t("dialog.mobileGuide.title")}</DialogTitle>
            <DialogDescription>{t("dialog.mobileGuide.desc")}</DialogDescription>
          </DialogHeader>
          <div className="mobile-guide-steps">
            <span><b>01</b><i>↕</i><strong>{t("dialog.mobileGuide.step1Title")}</strong><small>{t("dialog.mobileGuide.step1Desc")}</small></span>
            <span><b>02</b><i>↔</i><strong>{t("dialog.mobileGuide.step2Title")}</strong><small>{t("dialog.mobileGuide.step2Desc")}</small></span>
            <span><b>03</b><i>＋</i><strong>{t("dialog.mobileGuide.step3Title")}</strong><small>{t("dialog.mobileGuide.step3Desc")}</small></span>
          </div>
          <button className="guide-start" onClick={onCloseMobileGuide}>
            {t("dialog.mobileGuide.startBtn")} <ArrowRight size={17} />
          </button>
        </DialogContent>
      </Dialog>

      {/* 2. Resume Plan Dialog */}
      <Dialog open={resumePlanOpen} onOpenChange={onResumePlanOpenChange}>
        <DialogContent className="consult-dialog resume-plan-dialog">
          <DialogHeader className="consult-title">
            <p>CONTINUE YOUR PLAN</p>
            <DialogTitle>{t("dialog.resumePlan.title")}</DialogTitle>
            <DialogDescription>{t("dialog.resumePlan.desc")}</DialogDescription>
          </DialogHeader>
          {savedPlan && (
            <div className="resume-plan-summary">
              <span><small>{t("dialog.share.selectedProductsLabel")}</small><b>{savedPlan.productIds.map((id) => { const p = products.find((prod) => prod.id === id); return p ? t(`product.category.${CATEGORY_KEY[p.category] ?? p.category}`, { defaultValue: p.category }) : ""; }).filter(Boolean).join(" · ")}</b></span>
              <span><small>{t("dialog.resumePlan.termBudgetLabel")}</small><b>{savedPlan.term} · {savedPlan.budget}</b></span>
            </div>
          )}
          <button className="dialog-primary" onClick={onResumeSavedPlan}>
            {t("dialog.resumePlan.continueBtn")} <ArrowRight size={17} />
          </button>
          <button className="new-plan-button" onClick={onDiscardSavedPlan}>
            {t("dialog.resumePlan.startNewBtn")}
          </button>
        </DialogContent>
      </Dialog>

      {/* 3. Recommended Plan Dialog */}
      <Dialog open={recommendedPlanOpen} onOpenChange={onRecommendedPlanOpenChange}>
        <DialogContent className="consult-dialog recommended-plan-dialog">
          <DialogHeader className="consult-title">
            <p>RECOMMENDED RENTAL PLAN</p>
            <DialogTitle>{t("dialog.recommendedPlan.title")}</DialogTitle>
            <DialogDescription>{t("dialog.recommendedPlan.desc")}</DialogDescription>
          </DialogHeader>
          <div className="recommendation-summary">
            <span><small>{t("dialog.recommendedPlan.recProductsLabel")}</small><b>{selectedProducts.map((p) => t(`product.category.${CATEGORY_KEY[p.category] ?? p.category}`, { defaultValue: p.category })).join(" · ")}</b></span>
            <span><small>{t("dialog.share.termMonthlyFeeLabel")}</small><b>{t("dialog.share.termMonthlyFeeVal", { term, fee: formattedTotalMonthlyFee })}</b></span>
          </div>
          <button className="dialog-primary" onClick={() => onRecommendedPlanOpenChange(false)}>
            {t("dialog.recommendedPlan.exploreBtn")} <ArrowRight size={17} />
          </button>
          <button className="new-plan-button" onClick={onStartNewPlan}>
            {t("dialog.recommendedPlan.buildNewBtn")}
          </button>
        </DialogContent>
      </Dialog>

      {/* 4. Expired Share Dialog */}
      <Dialog open={expiredShareOpen} onOpenChange={onExpiredShareOpenChange}>
        <DialogContent className="consult-dialog expired-plan-dialog">
          <DialogHeader className="consult-title">
            <p>EXPIRED SHARE LINK</p>
            <DialogTitle>{t("dialog.expiredShare.title")}</DialogTitle>
            <DialogDescription>{t("dialog.expiredShare.desc")}</DialogDescription>
          </DialogHeader>
          <button className="dialog-primary" onClick={onStartNewPlan}>
            {t("dialog.recommendedPlan.buildNewBtn")} <ArrowRight size={17} />
          </button>
        </DialogContent>
      </Dialog>

      {/* 5. Booking Manage Dialog */}
      <Dialog open={bookingManageOpen} onOpenChange={onBookingManageOpenChange}>
        <DialogContent className="consult-dialog booking-manage-dialog">
          <DialogHeader className="consult-title">
            <p>MANAGE RESERVATION</p>
            <DialogTitle>{t("dialog.bookingManage.title")}</DialogTitle>
            <DialogDescription>{t("dialog.bookingManage.desc")}</DialogDescription>
          </DialogHeader>
          {bookingManageNotice && (
            <p className="booking-manage-notice" role="status">
              <Check size={14} /> {bookingManageNotice}
            </p>
          )}
          <div className="booking-confirm">
            <small>{t("dialog.bookingManage.currentTimeLabel")}</small>
            <b>{bookingDateLabel} · {bookingTime}</b>
          </div>
          <div className="booking-manage-actions">
            <button className="dialog-primary" onClick={onOpenReschedule}>
              {t("dialog.bookingManage.rescheduleBtn")} <ArrowRight size={16} />
            </button>
            <button className="booking-cancel-button" onClick={onOpenCancelConfirm}>
              <X size={15} /> {t("dialog.bookingManage.cancelBtn")}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* 6. Booking Cancel Confirm Alert Dialog */}
      <AlertDialog open={bookingCancelConfirmOpen} onOpenChange={onBookingCancelConfirmOpenChange}>
        <AlertDialogContent className="consult-dialog cancel-confirm-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("dialog.cancelConfirm.title")}</AlertDialogTitle>
            <AlertDialogDescription>{t("dialog.cancelConfirm.desc")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("dialog.cancelConfirm.backBtn")}</AlertDialogCancel>
            <AlertDialogAction onClick={onConfirmCancelBooking} className="cancel-action">
              {t("dialog.cancelConfirm.confirmCancelBtn")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
