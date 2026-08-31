import React from "react";
import { ArrowRight, ArrowLeft, PhoneCall, User, Gift } from "lucide-react";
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
                aria-label="이전 단계로"
              >
                <ArrowLeft size={14} />
                <span>STEP 1 · 일정 변경</span>
              </button>
            )}
            <DialogHeader className="consult-title">
              <p className="dialog-eyebrow">STEP 2 · FINAL RESERVATION</p>
              <DialogTitle className="dialog-main-title">
                상담 받으실 연락처를<br />입력해 주세요.
              </DialogTitle>
              <DialogDescription className="dialog-sub-desc">
                지점 전담 전문 상담사가 선택하신 일정에 맞춰 정밀 안내를 드립니다.
              </DialogDescription>
            </DialogHeader>

            {/* 플랜 요약 스트립 */}
            <div className="request-card-dark">
              <div className="request-meta-row">
                <span className="request-cat-list">{selectedProducts.map((p) => p.category).join(" · ")}</span>
                <span className="request-term-badge">{term}년 약정</span>
              </div>
              <div className="request-fee-row">
                <span className="request-fee-label">월 예상 렌탈료</span>
                <b className="request-fee-val">월 {formattedTotalMonthlyFee}원~</b>
              </div>
            </div>

            <div className="booking-confirm-dark">
              <span className="confirm-label">📞 예약 통화 일시</span>
              <b className="confirm-val">{bookingDateLabel} · {bookingTime}</b>
            </div>

            <form className="consult-form-dark" onSubmit={onSubmitConsultation}>
              <div className="input-group-dark">
                <label>
                  <span>성함</span>
                  <div className="input-icon-wrap">
                    <User size={15} />
                    <input
                      type="text"
                      placeholder="성함을 입력해 주세요"
                      required
                      value={customerName}
                      onChange={(e) => onCustomerNameChange(e.target.value)}
                    />
                  </div>
                </label>
              </div>

              <div className="input-group-dark">
                <label>
                  <span>연락처 (휴대폰 번호)</span>
                  <div className="input-icon-wrap">
                    <PhoneCall size={15} />
                    <input
                      type="tel"
                      placeholder="010-0000-0000"
                      required
                      value={customerPhone}
                      onChange={(e) => onCustomerPhoneChange(e.target.value)}
                    />
                  </div>
                </label>
              </div>

              <div className="input-group-dark">
                <label>
                  <span>추천인 코드 (선택)</span>
                  <div className="input-icon-wrap">
                    <Gift size={15} />
                    <input
                      type="text"
                      placeholder="추천인 코드가 있다면 입력해 주세요"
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
                  <span>[필수] 상담 접수 및 본인 확인을 위한 개인정보 수집·이용에 동의합니다.</span>
                </label>

                <label className="consent-line-dark sub-consent">
                  <input
                    type="checkbox"
                    checked={marketingConsent}
                    onChange={(e) => onMarketingConsentChange(e.target.checked)}
                  />
                  <span>[선택] 맞춤 결합 할인 및 월별 제휴 프로모션 안내 수신에 동의합니다.</span>
                </label>
              </div>

              <button
                type="submit"
                className="dialog-primary-cta"
                disabled={isSubmitting || !consentAgreed}
              >
                <span>{isSubmitting ? "상담 예약 접수 중..." : "30초 간편 상담 예약 완료"}</span>
                <ArrowRight size={16} />
              </button>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
