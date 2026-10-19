import React, { useState } from "react";
import { ymdKst } from "../../../../shared/kst";
import { LeadRange, quickRange } from "@/lib/leadDateRange";
import { DATE_RANGE_TEXTS } from "@/lib/customerSearchTexts";
import { AdminYearMonthArchiveBar } from "./AdminYearMonthArchiveBar";

export type QuickChipId = "today" | "yesterday" | "thisWeek" | "month" | "custom";

export interface AdminLeadDateQuickBarProps {
  range: LeadRange;
  onRangeChange: (range: LeadRange) => void;
  leadCountByMonth?: Record<number, number>;
}

export function AdminLeadDateQuickBar({
  range,
  onRangeChange,
  leadCountByMonth,
}: AdminLeadDateQuickBarProps) {
  const todayYmd = ymdKst(new Date());
  const initialYear = Number(todayYmd.slice(0, 4));
  const initialMonth = Number(todayYmd.slice(5, 7));

  const [activeChip, setActiveChip] = useState<QuickChipId>(() => {
    if (range.kind === "month") return "month";
    return range.mode ?? "custom";
  });

  const [savedYear, setSavedYear] = useState<number>(
    range.kind === "month" ? range.year : initialYear
  );
  const [savedMonth, setSavedMonth] = useState<number | "ALL">(
    range.kind === "month" ? range.month : initialMonth
  );

  const [customFrom, setCustomFrom] = useState<string>(
    range.kind === "day" ? range.from : todayYmd
  );
  const [customTo, setCustomTo] = useState<string>(
    range.kind === "day" ? range.to : todayYmd
  );

  const chips: Array<{ id: QuickChipId; label: string }> = [
    { id: "today", label: DATE_RANGE_TEXTS.today },
    { id: "yesterday", label: DATE_RANGE_TEXTS.yesterday },
    { id: "thisWeek", label: DATE_RANGE_TEXTS.thisWeek },
    { id: "month", label: DATE_RANGE_TEXTS.month },
    { id: "custom", label: DATE_RANGE_TEXTS.custom },
  ];

  const handleChipClick = (id: QuickChipId) => {
    setActiveChip(id);
    if (id === "today") {
      onRangeChange(quickRange("today"));
    } else if (id === "yesterday") {
      onRangeChange(quickRange("yesterday"));
    } else if (id === "thisWeek") {
      onRangeChange(quickRange("thisWeek"));
    } else if (id === "month") {
      onRangeChange({ kind: "month", year: savedYear, month: savedMonth });
    } else if (id === "custom") {
      const validTo = customTo < customFrom ? customFrom : customTo;
      setCustomTo(validTo);
      onRangeChange({ kind: "day", from: customFrom, to: validTo, mode: "custom" });
    }
  };

  const handleCustomFromChange = (newFrom: string) => {
    setCustomFrom(newFrom);
    const validTo = customTo < newFrom ? newFrom : customTo;
    if (validTo !== customTo) setCustomTo(validTo);
    onRangeChange({ kind: "day", from: newFrom, to: validTo, mode: "custom" });
  };

  const handleCustomToChange = (newTo: string) => {
    const validTo = newTo < customFrom ? customFrom : newTo;
    setCustomTo(validTo);
    onRangeChange({ kind: "day", from: customFrom, to: validTo, mode: "custom" });
  };

  const handleYearChange = (year: number) => {
    setSavedYear(year);
    onRangeChange({ kind: "month", year, month: savedMonth });
  };

  const handleMonthChange = (month: number | "ALL") => {
    setSavedMonth(month);
    onRangeChange({ kind: "month", year: savedYear, month });
  };

  return (
    <div style={{ marginBottom: "16px" }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "8px",
          marginBottom: activeChip === "month" ? "12px" : "0",
        }}
      >
        {chips.map((chip) => {
          const isSelected = activeChip === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => handleChipClick(chip.id)}
              style={{
                padding: "6px 14px",
                borderRadius: "20px",
                fontSize: "12px",
                fontWeight: isSelected ? 800 : 500,
                cursor: "pointer",
                border: isSelected
                  ? "1px solid var(--admin-accent-text)"
                  : "1px solid var(--admin-card-border)",
                background: isSelected ? "var(--admin-card)" : "var(--admin-bg)",
                color: isSelected ? "var(--admin-accent-text)" : "var(--admin-text-muted)",
                transition: "all 0.15s ease",
              }}
            >
              {chip.label}
            </button>
          );
        })}

        {activeChip === "custom" && (
          <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", marginLeft: "4px" }}>
            <input
              type="date"
              aria-label={DATE_RANGE_TEXTS.startDate}
              value={customFrom}
              onChange={(e) => handleCustomFromChange(e.target.value)}
              style={{
                background: "var(--admin-bg)",
                color: "var(--admin-text-main)",
                border: "1px solid var(--admin-card-border)",
                borderRadius: "6px",
                padding: "4px 8px",
                fontSize: "12px",
              }}
            />
            <span style={{ color: "var(--admin-text-muted)", fontSize: "12px" }}>~</span>
            <input
              type="date"
              aria-label={DATE_RANGE_TEXTS.endDate}
              value={customTo}
              onChange={(e) => handleCustomToChange(e.target.value)}
              style={{
                background: "var(--admin-bg)",
                color: "var(--admin-text-main)",
                border: "1px solid var(--admin-card-border)",
                borderRadius: "6px",
                padding: "4px 8px",
                fontSize: "12px",
              }}
            />
          </div>
        )}
      </div>

      {activeChip === "month" && (
        <AdminYearMonthArchiveBar
          selectedYear={savedYear}
          selectedMonth={savedMonth}
          onYearChange={handleYearChange}
          onMonthChange={handleMonthChange}
          leadCountByMonth={leadCountByMonth}
        />
      )}
    </div>
  );
}
