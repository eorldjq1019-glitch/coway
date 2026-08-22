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
  return (
    <>
      {/* 1. Mobile Guide Dialog */}
      <Dialog open={mobileGuideOpen} onOpenChange={onMobileGuideOpenChange}>
        <DialogContent className="consult-dialog mobile-guide-dialog">
          <DialogHeader>
            <p>OUR HOME TOUR</p>
            <DialogTitle>집을 걸으며,<br />필요한 가전을 찾아보세요.</DialogTitle>
            <DialogDescription>한 장면씩 천천히 살펴보고 마음에 드는 제품을 플랜에 담아보세요.</DialogDescription>
          </DialogHeader>
          <div className="mobile-guide-steps">
            <span><b>01</b><i>↕</i><strong>위·아래로 이동</strong><small>현관에서 거실까지</small></span>
            <span><b>02</b><i>↔</i><strong>좌·우로 방 이동</strong><small>거실에서 다른 방까지</small></span>
            <span><b>03</b><i>＋</i><strong>제품을 탭해 선택</strong><small>내 렌탈 플랜에 담기</small></span>
          </div>
          <button className="guide-start" onClick={onCloseMobileGuide}>
            투어 시작하기 <ArrowRight size={17} />
          </button>
        </DialogContent>
      </Dialog>

      {/* 2. Resume Plan Dialog */}
      <Dialog open={resumePlanOpen} onOpenChange={onResumePlanOpenChange}>
        <DialogContent className="consult-dialog resume-plan-dialog">
          <DialogHeader className="consult-title">
            <p>CONTINUE YOUR PLAN</p>
            <DialogTitle>지난 렌탈 플랜을<br />이어볼까요?</DialogTitle>
            <DialogDescription>브라우저에 임시로 저장된 선택 내용입니다. 언제든 제품을 다시 바꾸거나 비울 수 있어요.</DialogDescription>
          </DialogHeader>
          {savedPlan && (
            <div className="resume-plan-summary">
              <span><small>선택 제품</small><b>{savedPlan.productIds.map((id) => products.find((p) => p.id === id)?.category).join(" · ")}</b></span>
              <span><small>약정·희망 가격대</small><b>{savedPlan.term} · {savedPlan.budget}</b></span>
            </div>
          )}
          <button className="dialog-primary" onClick={onResumeSavedPlan}>
            이 플랜 이어보기 <ArrowRight size={17} />
          </button>
          <button className="new-plan-button" onClick={onDiscardSavedPlan}>
            새 플랜으로 시작하기
          </button>
        </DialogContent>
      </Dialog>

      {/* 3. Recommended Plan Dialog */}
      <Dialog open={recommendedPlanOpen} onOpenChange={onRecommendedPlanOpenChange}>
        <DialogContent className="consult-dialog recommended-plan-dialog">
          <DialogHeader className="consult-title">
            <p>RECOMMENDED RENTAL PLAN</p>
            <DialogTitle>추천 플랜을<br />함께 살펴보세요.</DialogTitle>
            <DialogDescription>{SHARE_BRAND_MESSAGE}</DialogDescription>
          </DialogHeader>
          <div className="recommendation-summary">
            <span><small>추천 제품</small><b>{selectedProducts.map((p) => p.category).join(" · ")}</b></span>
            <span><small>약정·예상 월 요금</small><b>{term} · 월 {formattedTotalMonthlyFee}원~</b></span>
          </div>
          <button className="dialog-primary" onClick={() => onRecommendedPlanOpenChange(false)}>
            이 추천 플랜으로 둘러보기 <ArrowRight size={17} />
          </button>
          <button className="new-plan-button" onClick={onStartNewPlan}>
            내 플랜 새로 구성하기
          </button>
        </DialogContent>
      </Dialog>

      {/* 4. Expired Share Dialog */}
      <Dialog open={expiredShareOpen} onOpenChange={onExpiredShareOpenChange}>
        <DialogContent className="consult-dialog expired-plan-dialog">
          <DialogHeader className="consult-title">
            <p>EXPIRED SHARE LINK</p>
            <DialogTitle>공유 링크가<br />만료되었어요.</DialogTitle>
            <DialogDescription>보안을 위해 공유 플랜 링크는 발급 후 7일이 지나면 자동으로 만료됩니다.</DialogDescription>
          </DialogHeader>
          <button className="dialog-primary" onClick={onStartNewPlan}>
            내 플랜 새로 구성하기 <ArrowRight size={17} />
          </button>
        </DialogContent>
      </Dialog>

      {/* 5. Booking Manage Dialog */}
      <Dialog open={bookingManageOpen} onOpenChange={onBookingManageOpenChange}>
        <DialogContent className="consult-dialog booking-manage-dialog">
          <DialogHeader className="consult-title">
            <p>MANAGE RESERVATION</p>
            <DialogTitle>상담 통화 예약을<br />관리하세요.</DialogTitle>
            <DialogDescription>예약 시간을 변경하거나 통화 예약을 취소할 수 있습니다.</DialogDescription>
          </DialogHeader>
          {bookingManageNotice && (
            <p className="booking-manage-notice" role="status">
              <Check size={14} /> {bookingManageNotice}
            </p>
          )}
          <div className="booking-confirm">
            <small>현재 예약 통화 시간</small>
            <b>{bookingDateLabel} · {bookingTime}</b>
          </div>
          <div className="booking-manage-actions">
            <button className="dialog-primary" onClick={onOpenReschedule}>
              통화 시간 변경하기 <ArrowRight size={16} />
            </button>
            <button className="booking-cancel-button" onClick={onOpenCancelConfirm}>
              <X size={15} /> 예약 취소하기
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* 6. Booking Cancel Confirm Alert Dialog */}
      <AlertDialog open={bookingCancelConfirmOpen} onOpenChange={onBookingCancelConfirmOpenChange}>
        <AlertDialogContent className="consult-dialog cancel-confirm-dialog">
          <AlertDialogHeader>
            <AlertDialogTitle>상담 예약을 취소할까요?</AlertDialogTitle>
            <AlertDialogDescription>취소 후에도 홈 투어에서 언제든 새로운 상담 시간을 다시 예약할 수 있어요.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>돌아가기</AlertDialogCancel>
            <AlertDialogAction onClick={onConfirmCancelBooking} className="cancel-action">
              예약 취소
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
