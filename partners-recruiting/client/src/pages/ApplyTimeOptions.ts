export const timeOptions = [
  { label: "오전 9시~12시", slots: ["오전 9시~10시", "오전 10시~11시", "오전 11시~12시"] },
  { label: "오후 12시~3시", slots: ["오후 12시~1시", "오후 1시~2시", "오후 2시~3시"] },
  { label: "오후 3시~5시", slots: ["오후 3시~4시", "오후 4시~5시"] },
  { label: "시간 조율 희망", slots: ["평일 중 편한 시간"] },
] as const;

export const weekdayOptions = ["월", "화", "수", "목", "금"] as const;

export type TimeOptionLabel = (typeof timeOptions)[number]["label"];
export type WeekdayOption = (typeof weekdayOptions)[number];

export interface BasePreferenceDraft {
  preferredTime?: string;
  preferredTimeSlot?: string;
  preferredContactMethod?: string;
  preferredDays?: string[];
}

export function sanitizePreferenceDraft<T extends BasePreferenceDraft>(draft: T): T {
  if (!draft || typeof draft !== "object") {
    return {} as T;
  }

  const result: T = { ...draft };

  const matchedTime = timeOptions.find((opt) => opt.label === draft.preferredTime);
  if (!matchedTime) {
    result.preferredTime = "";
    result.preferredTimeSlot = "";
  } else {
    result.preferredTime = matchedTime.label;
    const isSlotValid = Boolean(
      draft.preferredTimeSlot &&
        (matchedTime.slots as readonly string[]).includes(draft.preferredTimeSlot)
    );
    result.preferredTimeSlot = isSlotValid ? draft.preferredTimeSlot : "";
  }

  if (Array.isArray(draft.preferredDays)) {
    result.preferredDays = draft.preferredDays.filter((day) =>
      (weekdayOptions as readonly string[]).includes(day)
    );
  }

  return result;
}
