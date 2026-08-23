import React from "react";
import { ArrowRight } from "lucide-react";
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
}: ConsultDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="consult-dialog" showCloseButton={!consultSent}>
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
            <DialogHeader className="consult-title">
              <p>CONSULTATION REQUEST</p>
              <DialogTitle>
                선택하신 플랜으로<br />상담을 도와드릴까요?
              </DialogTitle>
              <DialogDescription>
                선택하신 제품과 약정 조건을 바탕으로 전문 상담사가 연락드립니다.
              </DialogDescription>
            </DialogHeader>

            <div className="request-card">
              <span>{selectedProducts.map((p) => p.category).join(" · ")}</span>
              <i />
              <span>{term}</span>
              <i />
              <span>월 합산 {formattedTotalMonthlyFee}원~</span>
            </div>

            <div className="booking-confirm">
              <small>선택하신 통화 시간</small>
              <b>{bookingDateLabel} · {bookingTime}</b>
            </div>

            <form className="consult-form" onSubmit={onSubmitConsultation}>
              <label>
                <span>이름</span>
                <input
                  type="text"
                  placeholder="홍길동"
                  required
                  value={customerName}
                  onChange={(e) => onCustomerNameChange(e.target.value)}
                />
              </label>
              <label>
                <span>연락처</span>
                <input
                  type="tel"
                  placeholder="010-0000-0000"
                  required
                  value={customerPhone}
                  onChange={(e) => onCustomerPhoneChange(e.target.value)}
                />
              </label>
              <label>
                <span>추천인 코드 (선택)</span>
                <input
                  type="text"
                  placeholder="추천인 코드가 있다면 입력해주세요"
                  value={referralCode}
                  onChange={(e) => onReferralCodeChange(e.target.value)}
                />
              </label>

              <label className="consent-line consent-all">
                <input
                  type="checkbox"
                  checked={consentAgreed && marketingConsent}
                  onChange={(e) => {
                    onConsentAgreedChange(e.target.checked);
                    onMarketingConsentChange(e.target.checked);
                  }}
                />
                <span>전체 동의</span>
              </label>

              <label className="consent-line">
                <input
                  type="checkbox"
                  required
                  checked={consentAgreed}
                  onChange={(e) => onConsentAgreedChange(e.target.checked)}
                />
                <span>상담 안내를 위한 개인정보 수집·이용에 동의합니다.</span>
              </label>

              <label className="consent-line">
                <input
                  type="checkbox"
                  checked={marketingConsent}
                  onChange={(e) => onMarketingConsentChange(e.target.checked)}
                />
                <span style={{ fontSize: "11px", color: "#666" }}>
                  [선택] 맞춤 렌탈 혜택 및 프로모션 안내 수신에 동의합니다.
                </span>
              </label>

              <button
                type="submit"
                className="dialog-primary"
                disabled={isSubmitting || !consentAgreed}
              >
                {isSubmitting ? "상담 요청 중..." : "이 내용으로 상담 요청하기"}{" "}
                <ArrowRight size={17} />
              </button>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
