import React from "react";
import { Calendar, ChevronDown, Filter } from "lucide-react";
import "./AdminYearMonthArchiveBar.css";

interface AdminYearMonthArchiveBarProps {
  selectedYear: number;
  selectedMonth: number | "ALL";
  availableYears?: number[];
  onYearChange: (year: number) => void;
  onMonthChange: (month: number | "ALL") => void;
  leadCountByMonth?: Record<number, number>;
}

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export function AdminYearMonthArchiveBar({
  selectedYear,
  selectedMonth,
  availableYears = [2026, 2025, 2024],
  onYearChange,
  onMonthChange,
  leadCountByMonth = {},
}: AdminYearMonthArchiveBarProps) {
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;

  return (
    <div className="archive-bar-container">
      <div className="archive-year-selector">
        <Calendar size={15} className="archive-icon" />
        <select
          value={selectedYear}
          onChange={(e) => onYearChange(Number(e.target.value))}
          className="year-dropdown"
        >
          {availableYears.map((yr) => (
            <option key={yr} value={yr}>
              {yr}년 아카이브 {yr === currentYear ? "(올해)" : ""}
            </option>
          ))}
        </select>
        <ChevronDown size={13} className="dropdown-arrow" />
      </div>

      <div className="archive-months-track">
        <button
          type="button"
          className={`month-tab ${selectedMonth === "ALL" ? "active" : ""}`}
          onClick={() => onMonthChange("ALL")}
        >
          {selectedYear}년 전체
        </button>

        {MONTHS.map((m) => {
          const isCurrent = selectedYear === currentYear && m === currentMonth;
          const count = leadCountByMonth[m];
          const isSelected = selectedMonth === m;

          return (
            <button
              key={m}
              type="button"
              className={`month-tab ${isSelected ? "active" : ""} ${isCurrent ? "is-current" : ""}`}
              onClick={() => onMonthChange(m)}
            >
              <span>{m}월</span>
              {isCurrent && <small className="current-badge">당월</small>}
              {count !== undefined && count > 0 && (
                <span className="count-pill">{count}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
