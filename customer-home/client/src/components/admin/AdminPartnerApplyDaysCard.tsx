import React from "react";

interface AdminPartnerApplyDaysCardProps {
  applyLockedWeekdays: number[];
  onChangeWeekdays: (weekdays: number[]) => void;
}

const WEEKDAYS = [
  { label: "월요일", dayValue: 1 },
  { label: "화요일", dayValue: 2 },
  { label: "수요일", dayValue: 3 },
  { label: "목요일", dayValue: 4 },
  { label: "금요일", dayValue: 5 },
  { label: "토요일", dayValue: 6 },
  { label: "일요일", dayValue: 0 },
];

export function AdminPartnerApplyDaysCard({
  applyLockedWeekdays,
  onChangeWeekdays,
}: AdminPartnerApplyDaysCardProps) {
  const handleToggle = (dayValue: number) => {
    if (applyLockedWeekdays.includes(dayValue)) {
      onChangeWeekdays(applyLockedWeekdays.filter((d) => d !== dayValue).sort((a, b) => a - b));
    } else {
      onChangeWeekdays([...applyLockedWeekdays, dayValue].sort((a, b) => a - b));
    }
  };

  return (
    <section className="partner-section">
      <h2>상담 쉬는 요일</h2>
      <p style={{ fontSize: "0.82rem", color: "var(--admin-text-muted, #5f5f5f)", marginTop: "0.25rem", marginBottom: "0.75rem" }}>
        고른 요일에는 상담 연락을 하지 않아요. 신청은 매일 받고, 신청 화면에 “그 요일은 상담 연락이 쉬어요” 안내가 보여요.
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.8rem", alignItems: "center" }}>
        {WEEKDAYS.map(({ label, dayValue }) => {
          const isChecked = applyLockedWeekdays.includes(dayValue);
          return (
            <label
              key={dayValue}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.35rem",
                fontSize: "0.85rem",
                cursor: "pointer",
                padding: "0.35rem 0.65rem",
                borderRadius: "6px",
                border: "1px solid var(--admin-card-border)",
                background: isChecked ? "var(--admin-danger-soft, rgba(239, 68, 68, 0.1))" : "var(--admin-card)",
                fontWeight: isChecked ? 600 : 400,
                color: isChecked ? "var(--admin-danger, #ef4444)" : "var(--admin-text-main)",
              }}
            >
              <input
                type="checkbox"
                checked={isChecked}
                onChange={() => handleToggle(dayValue)}
                aria-label={label}
              />
              <span>{label}</span>
            </label>
          );
        })}
      </div>
    </section>
  );
}
