import React from "react";
import { ArrowRight, Check, CircleCheck, Copy, Sparkles, X } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Product } from "./types";

interface ConsultDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  consultSent: boolean;
  bookingCancelled: boolean;
  customerName: string;
  onCustomerNameChange: (name: string) => void;
  customerPhone: string;
  onCustomerPhoneChange: (phone: string) => void;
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
          bookingCancelled ? (
            <div className="sent-state">
              <div className="sent-check cancelled"><X size={29} /></div>
              <DialogTitle>예약을 취소했어요.</DialogTitle>
              <DialogDescription>
                선택하신 제품의 상담 통화 예약이 취소되었습니다. 필요할 때 다시 새로운 상담 시간을 선택할 수 있어요.
              </DialogDescription>
              <div className="booking-confirm cancelled">
                <small>취소된 예약</small>
                <b>{bookingDateLabel} · {bookingTime}</b>
              </div>
              <DialogClose asChild>
                <button className="dialog-primary">
                  홈 투어 계속하기 <ArrowRight size={17} />
                </button>
              </DialogClose>
            </div>
          ) : (
            <div className="sent-state">
              <div className="sent-check"><CircleCheck size={29} /></div>
              <DialogTitle>상담 요청을 준비했어요.</DialogTitle>
              <DialogDescription>
                <b>{customerName}</b>님이 선택하신 {selectedProducts.length}개 제품과 조건을 확인한 뒤, 담당자가 연락드릴 예정입니다.
              </DialogDescription>
              <div className="request-card">
                <span>{selectedProducts.map((p) => p.category).join(" · ")}</span>
                <i />
                <span>{term}</span>
                <i />
                <span>월 합산 {formattedTotalMonthlyFee}원~</span>
              </div>
              <div className="booking-confirm">
                <small>예약 통화 시간</small>
                <b>{bookingDateLabel} · {bookingTime}</b>
              </div>

              {portalToken && (
                <div style={{ marginTop: "10px", padding: "12px", background: "#f8f2e9", border: "1px solid #dfd2c2", textAlign: "left" }}>
                  <small style={{ display: "block", color: "#8a644c", fontSize: "9px", fontWeight: 600, marginBottom: "5px" }}>
                    나의 상담 및 설치 준비 현황 링크 (30일 유효)
                  </small>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <input
                      readOnly
                      value={`${window.location.origin}/my-consultation/${portalToken}`}
                      style={{ flex: 1, padding: "5px 8px", fontSize: "10px", background: "#fff", border: "1px solid #d8c6b4" }}
                    />
                    <button
                      type="button"
                      onClick={onCopyPortalLink}
                      style={{ padding: "5px 10px", fontSize: "10px", background: "#8a644c", color: "#fff", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}
                    >
                      {copiedPortalLink ? <Check size={12} /> : <Copy size={12} />}
                      {copiedPortalLink ? "복사됨" : "복사"}
                    </button>
                  </div>
                </div>
              )}

              <div className="sent-actions">
                <button type="button" className="booking-manage-launch" onClick={onOpenBookingManage}>
                  예약 날짜·시간 관리 <ArrowRight size={14} />
                </button>
                <DialogClose asChild>
                  <button className="dialog-primary">
                    홈 투어 계속하기 <ArrowRight size={17} />
                  </button>
                </DialogClose>
              </div>
            </div>
          )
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

            <form onSubmit={onSubmitConsultation}>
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

              <label className="consent-line">
                <input
                  type="checkbox"
                  required
                  checked={consentAgreed}
                  onChange={(e) => onConsentAgreedChange(e.target.checked)}
                />
                <span>상담 안내를 위한 개인정보 수집·이용에 동의합니다.</span>
              </label>

              <label className="consent-line" style={{ marginTop: "4px" }}>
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
