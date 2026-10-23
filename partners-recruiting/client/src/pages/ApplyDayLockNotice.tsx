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
    const todayName = KST_WEEKDAY_NAMES[today] ?? "";
    const lockedListText = formatLockedDaysText(lockedWeekdays);

    return (
      <div
        role="alert"
        data-testid="apply-day-lock-notice"
        className="p-3 mb-4 rounded-xl text-sm font-medium border text-red-600 bg-red-500/10 border-red-500/30"
      >
        오늘({todayName})은 신청을 받지 않습니다. 잠금 요일: {lockedListText}. 다른 요일에 다시 신청해 주세요.
      </div>
    );
  }

  const lockedListText = formatLockedDaysText(lockedWeekdays);
  return (
    <div
      data-testid="apply-day-lock-info"
      className="p-3 mb-4 rounded-xl text-sm border border-border text-muted-foreground"
    >
      {lockedListText}요일에는 신청을 받지 않아요. 다른 요일에 신청해 주세요.
    </div>
  );
}
