import React from "react";
import { ArrowRight, Check, CircleCheck } from "lucide-react";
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
}: BookingDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="consult-dialog booking-dialog">
        <DialogHeader className="consult-title">
          <p>{bookingPurpose === "reschedule" ? "RESCHEDULE CALL" : "CALL RESERVATION"}</p>
          <DialogTitle>
            {bookingPurpose === "reschedule" ? (
              <>통화 가능한 시간으로<br />예약을 변경하세요.</>
            ) : (
              <>편안한 시간에<br />통화 상담을 예약하세요.</>
            )}
          </DialogTitle>
          <DialogDescription>
            선택하신 제품과 조건을 기준으로 담당자가 예약 시간에 연락드립니다.
          </DialogDescription>
        </DialogHeader>

        <div className="booking-plan-strip">
          <span>{selectedProducts.length}개 제품</span>
          <i />
          <span>월 합산 {formattedTotalMonthlyFee}원~</span>
        </div>

        <div className="booking-assurance">
          <CircleCheck size={13} />
          <span>
            <b>예약 후에도 날짜·시간을 변경하거나 취소할 수 있어요.</b>
            <small>예약 관리 화면에서 언제든 조정할 수 있습니다.</small>
          </span>
        </div>

        <section className="booking-section">
          <div className="booking-section-title">
            <span>01</span>
            <h3>통화 가능한 날짜</h3>
            <b>{bookingDateLabel}</b>
          </div>
          <Calendar
            mode="single"
            selected={bookingDate}
            onSelect={onSelectBookingDate}
            disabled={{ before: new Date() }}
            className="booking-calendar"
          />
        </section>

        <section className="booking-section">
          <div className="booking-section-title">
            <span>02</span>
            <h3>통화 가능한 시간</h3>
            <b>{bookingTime}</b>
          </div>
          <div className="time-slot-grid">
            {bookingTimes.map((time) => (
              <button
                key={time}
                className={bookingTime === time ? "active" : ""}
                onClick={() => onSelectBookingTime(time)}
              >
                {bookingTime === time && <Check size={12} />}
                {time}
              </button>
            ))}
          </div>
        </section>

        <button
          className="dialog-primary"
          disabled={!bookingDate || !bookingTime}
          onClick={onConfirmBooking}
        >
          {bookingPurpose === "reschedule" ? "변경 내용 저장하기" : "이 시간으로 상담 정보 입력"}{" "}
          <ArrowRight size={17} />
        </button>
      </DialogContent>
    </Dialog>
  );
}
