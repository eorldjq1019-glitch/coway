import React from "react";
import { ArrowRight, Check, CircleCheck, Copy, X } from "lucide-react";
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
  portalToken: string | null;
  copiedPortalLink: boolean;
  onCopyPortalLink: () => void;
  onOpenBookingManage: () => void;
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
}: ConsultSentViewProps) {
  if (bookingCancelled) {
    return (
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
    );
  }

  return (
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
  );
}
