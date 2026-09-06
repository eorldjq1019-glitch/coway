import React from "react";
import { ArrowRight, ArrowLeft, Check, Calendar as CalendarIcon, Clock } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PrimaryCta } from "@/components/home/ui/PrimaryCta";
import { toKstDateString } from "@shared/kst";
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
  const { t } = useI18n();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="consult-dialog booking-dialog modern-dark-dialog">
        {/* STEP 1 뒤로가기 버튼 */}
        {onGoBack && (
          <button
            type="button"
            className="dialog-back-btn"
            onClick={onGoBack}
            aria-label={t("a11y.booking.goBack")}
          >
            <ArrowLeft size={14} />
            <span>{t("dialog.booking.backToCart")}</span>
          </button>
        )}

        <DialogHeader className="consult-title">
          <p className="dialog-eyebrow">
            {bookingPurpose === "reschedule" ? t("dialog.booking.eyebrowReschedule") : t("dialog.booking.eyebrowInitial")}
          </p>
          <DialogTitle className="dialog-main-title">
            {bookingPurpose === "reschedule" ? (
              <>{t("dialog.booking.titleRescheduleLine1")}<br />{t("dialog.booking.titleRescheduleLine2")}</>
            ) : (
              <>{t("dialog.booking.titleInitialLine1")}<br />{t("dialog.booking.titleInitialLine2")}</>
            )}
          </DialogTitle>
          <DialogDescription className="dialog-sub-desc">
            {t("dialog.booking.subDesc")}
          </DialogDescription>
        </DialogHeader>

        <div className="booking-plan-strip-dark">
          <span>{t("dialog.booking.selectedAppliancesCount", { count: selectedProducts.length })}</span>
          <span className="dot-sep">·</span>
          <span className="highlight-cyan">{t("dialog.booking.estimatedMonthlyFee", { fee: formattedTotalMonthlyFee })}</span>
        </div>

        <section className="booking-dark-section">
          <div className="booking-section-header">
            <div className="section-label-group">
              <CalendarIcon size={14} className="section-icon" />
              <h4>{t("dialog.booking.desiredDate")}</h4>
            </div>
            <span className="selected-tag">{bookingDateLabel}</span>
          </div>
          <div className="calendar-dark-wrapper py-2">
            <input
              type="date"
              min={toKstDateString(new Date())}
              value={bookingDate ? toKstDateString(bookingDate) : ""}
              onChange={(e) => {
                if (e.target.value) {
                  const [y, m, d] = e.target.value.split("-").map(Number);
                  onSelectBookingDate(new Date(y, m - 1, d));
                } else {
                  onSelectBookingDate(undefined);
                }
              }}
              aria-label={t("dialog.booking.desiredDate")}
              className="w-full bg-slate-900 border border-slate-700 text-slate-100 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary font-mono"
            />
          </div>
        </section>

        <section className="booking-dark-section">
          <div className="booking-section-header">
            <div className="section-label-group">
              <Clock size={14} className="section-icon" />
              <h4>{t("dialog.booking.desiredTime")}</h4>
            </div>
            <span className="selected-tag">{bookingTime || t("dialog.booking.timeNotSelected")}</span>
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

        <PrimaryCta
          type="button"
          className="w-full"
          disabled={!bookingDate || !bookingTime}
          onClick={onConfirmBooking}
          icon={<ArrowRight size={16} />}
        >
          {bookingPurpose === "reschedule" ? t("dialog.booking.saveReschedule") : t("dialog.booking.nextContactInput")}
        </PrimaryCta>
      </DialogContent>
    </Dialog>
  );
}
