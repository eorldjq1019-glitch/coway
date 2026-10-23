import React, { useState } from "react";
import { ymdKst } from "../../../../shared/kst.js";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface LeaveRangeCalendarProps {
  value?: { from?: string | null; until?: string | null };
  onChange?: (range: { from: string; until: string }) => void;
  todayKst?: string;
}

export function LeaveRangeCalendar({ value, onChange, todayKst }: LeaveRangeCalendarProps) {
  const today = todayKst ?? ymdKst();
  const initDate = value?.from || value?.until || today;
  const [initY, initM] = initDate.split("-").map(Number);
  const [currentYear, setCurrentYear] = useState(initY || 2026);
  const [currentMonth, setCurrentMonth] = useState(initM || 10);
  const [selectingFrom, setSelectingFrom] = useState<string | null>(null);

  const prevMonth = () => {
    if (currentMonth === 1) {
      setCurrentYear((y) => y - 1);
      setCurrentMonth(12);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (currentMonth === 12) {
      setCurrentYear((y) => y + 1);
      setCurrentMonth(1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  const handleDateClick = (dStr: string) => {
    if (!selectingFrom) {
      setSelectingFrom(dStr);
    } else if (dStr < selectingFrom) {
      setSelectingFrom(dStr);
    } else {
      onChange?.({ from: selectingFrom, until: dStr });
      setSelectingFrom(null);
    }
  };

  const daysInMonth = new Date(Date.UTC(currentYear, currentMonth, 0)).getUTCDate();
  const firstDay = new Date(Date.UTC(currentYear, currentMonth - 1, 1)).getUTCDay();

  const activeFrom = selectingFrom ?? value?.from ?? null;
  const activeUntil = selectingFrom ? null : (value?.until ?? null);
  const weekdays = ["일", "월", "화", "수", "목", "금", "토"];

  return (
    <div style={{ width: "260px", userSelect: "none", fontSize: "12px", padding: "4px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
        <button
          type="button"
          aria-label="이전 달"
          onClick={prevMonth}
          style={{ background: "none", border: "none", cursor: "pointer", padding: "4px", color: "inherit" }}
        >
          <ChevronLeft size={16} />
        </button>
        <span style={{ fontWeight: 600 }}>{`${currentYear}년 ${currentMonth}월`}</span>
        <button
          type="button"
          aria-label="다음 달"
          onClick={nextMonth}
          style={{ background: "none", border: "none", cursor: "pointer", padding: "4px", color: "inherit" }}
        >
          <ChevronRight size={16} />
        </button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", textAlign: "center", marginBottom: "4px", color: "var(--admin-text-muted, #888)" }}>
        {weekdays.map((w, idx) => (
          <div key={w} style={{ minWidth: "36px", height: "24px", lineHeight: "24px", color: idx === 0 ? "#ef4444" : idx === 6 ? "#3b82f6" : undefined }}>
            {w}
          </div>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "2px" }}>
        {Array.from({ length: firstDay }).map((_, i) => (
          <div key={`blank-${i}`} style={{ minWidth: "36px", height: "36px" }} />
        ))}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const day = i + 1;
          const dStr = `${currentYear}-${String(currentMonth).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
          const isPast = dStr < today;
          const isStart = dStr === activeFrom;
          const isEnd = dStr === activeUntil;
          const isInRange = Boolean(activeFrom && activeUntil && dStr >= activeFrom && dStr <= activeUntil);
          const isSelected = isStart || isEnd;

          let bg = "transparent";
          let color = "inherit";
          if (isSelected) {
            bg = "var(--admin-accent, #2563eb)";
            color = "#ffffff";
          } else if (isInRange) {
            bg = "rgba(37, 99, 235, 0.15)";
          }

          return (
            <button
              key={dStr}
              type="button"
              aria-label={`${currentYear}년 ${currentMonth}월 ${day}일`}
              disabled={isPast}
              onClick={() => handleDateClick(dStr)}
              style={{
                minWidth: "36px",
                minHeight: "36px",
                width: "100%",
                borderRadius: isSelected ? "4px" : isInRange ? "0" : "4px",
                background: bg,
                color: isPast ? "#9ca3af" : color,
                cursor: isPast ? "not-allowed" : "pointer",
                border: "none",
                fontSize: "12px",
                fontWeight: isSelected ? 700 : 400,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {day}
            </button>
          );
        })}
      </div>
    </div>
  );
}
export default LeaveRangeCalendar;
