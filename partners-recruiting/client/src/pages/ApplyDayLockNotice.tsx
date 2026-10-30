import React from "react";

export function kstWeekdayFromDate(date: Date = new Date()): number {
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  return kst.getUTCDay();
}

export const KST_WEEKDAY_NAMES: Record<number, string> = {
  0: "일요일",
  1: "월요일",
  2: "화요일",
  3: "수요일",
  4: "목요일",
  5: "금요일",
  6: "토요일",
};

export const KST_WEEKDAY_SHORT: Record<number, string> = {
  0: "일",
  1: "월",
  2: "화",
  3: "수",
  4: "목",
  5: "금",
  6: "토",
};

export function isDayLocked(lockedWeekdays?: number[] | null, now: Date = new Date()): boolean {
  if (!Array.isArray(lockedWeekdays) || lockedWeekdays.length === 0) return false;
  const today = kstWeekdayFromDate(now);
  return lockedWeekdays.includes(today);
}

export function formatLockedDaysText(lockedWeekdays: number[]): string {
  const sorted = [...lockedWeekdays].sort((a, b) => {
    const orderA = a === 0 ? 7 : a;
    const orderB = b === 0 ? 7 : b;
    return orderA - orderB;
  });
  return sorted.map((d) => KST_WEEKDAY_SHORT[d] ?? String(d)).join("·");
}

interface ApplyDayLockNoticeProps {
  lockedWeekdays?: number[] | null;
  now?: Date;
}

export function ApplyDayLockNotice({ lockedWeekdays, now = new Date() }: ApplyDayLockNoticeProps) {
  if (!Array.isArray(lockedWeekdays) || lockedWeekdays.length === 0) return null;

  if (isDayLocked(lockedWeekdays, now)) {
    const today = kstWeekdayFromDate(now);
    const todayShort = KST_WEEKDAY_SHORT[today] ?? "";

    return (
      <div
        role="alert"
        data-testid="apply-day-lock-notice"
        className="p-3 mb-4 rounded-xl text-sm font-medium border text-red-600 bg-red-500/10 border-red-500/30"
      >
        {todayShort}요일은 상담 연락이 쉬어요. 신청은 언제든 가능하고, 가능한 날 연락드려요.
      </div>
    );
  }

  const lockedListText = formatLockedDaysText(lockedWeekdays);
  return (
    <div
      data-testid="apply-day-lock-info"
      className="p-3 mb-4 rounded-xl text-sm border border-border text-muted-foreground"
    >
      {lockedListText}요일은 상담 연락이 쉬어요. 신청은 언제든 가능하고, 가능한 날 연락드려요.
    </div>
  );
}
