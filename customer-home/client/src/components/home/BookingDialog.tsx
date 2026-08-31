import React from "react";
import { ArrowRight, ArrowLeft, Check, Calendar as CalendarIcon, Clock } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Calendar } from "@/components/ui/calendar";
import { Product, bookingTimes } from "./types";

interface BookingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bookingPurpose: "initial" | "reschedule";
  selectedProducts: Product[];
  formattedTotalMonthlyFee: string;
  bookingDate: Date | undefined;
  onSelectBookingDate: (date: Date | undefined) => void;
  bookingDateLabel: string;
  bookingTime: string;
  onSelectBookingTime: (time: string) => void;
  onConfirmBooking: () => void;
  onGoBack?: () => void;
}

export function BookingDialog({
  open,
  onOpenChange,
  bookingPurpose,
  selectedProducts,
  formattedTotalMonthlyFee,
  bookingDate,
  onSelectBookingDate,
  bookingDateLabel,
  bookingTime,
  onSelectBookingTime,
  onConfirmBooking,
  onGoBack,
}: BookingDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="consult-dialog booking-dialog modern-dark-dialog">
        {/* STEP 1 뒤로가기 버튼 */}
        {onGoBack && (
          <button
            type="button"
            className="dialog-back-btn"
            onClick={onGoBack}
            aria-label="이전 화면으로"
          >
            <ArrowLeft size={14} />
            <span>장바구니 · 플랜 수정</span>
          </button>
        )}

        <DialogHeader className="consult-title">
          <p className="dialog-eyebrow">
            {bookingPurpose === "reschedule" ? "RESCHEDULE CALL" : "STEP 1 · CALL RESERVATION"}
          </p>
          <DialogTitle className="dialog-main-title">
            {bookingPurpose === "reschedule" ? (
              <>통화 가능한 시간으로<br />예약을 변경해 주세요.</>
            ) : (
              <>편안하게 통화 가능한<br />상담 일정을 선택해 주세요.</>
            )}
          </DialogTitle>
          <DialogDescription className="dialog-sub-desc">
            선택하신 렌탈 플랜을 토대로 전담 매니저가 약속된 시간에 전화드립니다.
          </DialogDescription>
        </DialogHeader>

        <div className="booking-plan-strip-dark">
          <span>{selectedProducts.length}개 가전 선택됨</span>
          <span className="dot-sep">·</span>
          <span className="highlight-cyan">월 예상 {formattedTotalMonthlyFee}원~</span>
        </div>

        <section className="booking-dark-section">
          <div className="booking-section-header">
            <div className="section-label-group">
              <CalendarIcon size={14} className="section-icon" />
              <h4>상담 희망 날짜</h4>
            </div>
            <span className="selected-tag">{bookingDateLabel}</span>
          </div>
          <div className="calendar-dark-wrapper">
            <Calendar
              mode="single"
              selected={bookingDate}
              onSelect={onSelectBookingDate}
              disabled={{ before: new Date() }}
              className="booking-calendar-dark"
            />
          </div>
        </section>

        <section className="booking-dark-section">
          <div className="booking-section-header">
            <div className="section-label-group">
              <Clock size={14} className="section-icon" />
              <h4>상담 희망 시간</h4>
            </div>
            <span className="selected-tag">{bookingTime || "시간 미선택"}</span>
          </div>
          <div className="time-slot-grid-dark">
            {bookingTimes.map((time) => {
              const isSelected = bookingTime === time;
              return (
                <button
                  key={time}
                  type="button"
                  className={`time-slot-pill ${isSelected ? "active" : ""}`}
                  onClick={() => onSelectBookingTime(time)}
                >
                  {isSelected && <Check size={12} />}
                  <span>{time}</span>
                </button>
              );
            })}
          </div>
        </section>

        <button
          type="button"
          className="dialog-primary-cta"
          disabled={!bookingDate || !bookingTime}
          onClick={onConfirmBooking}
        >
          <span>{bookingPurpose === "reschedule" ? "일정 변경 저장하기" : "다음: 연락처 입력하기"}</span>
          <ArrowRight size={16} />
        </button>
      </DialogContent>
    </Dialog>
  );
}
