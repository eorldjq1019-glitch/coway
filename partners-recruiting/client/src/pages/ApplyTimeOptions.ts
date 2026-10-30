export const timeOptions = [
  { label: "오전 9시~12시" },
  { label: "오후 12시~3시" },
  { label: "오후 3시~5시" },
  { label: "시간 조율 희망" },
] as const;

export const weekdayOptions = ["월", "화", "수", "목", "금"] as const;

export type TimeOptionLabel = (typeof timeOptions)[number]["label"];
export type WeekdayOption = (typeof weekdayOptions)[number];

export interface BasePreferenceDraft {
  preferredTime?: string;
  preferredContactMethod?: string;
  preferredDays?: string[];
  [key: string]: unknown;
}

export function sanitizePreferenceDraft<T extends BasePreferenceDraft>(draft: T): T {
  if (!draft || typeof draft !== "object") {
    return {} as T;
  }

  const { preferredTimeSlot: _discardedSlot, ...rest } = draft as Record<string, unknown>;
  const result: T = { ...rest } as T;

  const matchedTime = timeOptions.find((opt) => opt.label === draft.preferredTime);
  if (!matchedTime) {
    result.preferredTime = "";
  } else {
    result.preferredTime = matchedTime.label;
  }

  if (Array.isArray(draft.preferredDays)) {
    result.preferredDays = draft.preferredDays.filter((day) =>
      (weekdayOptions as readonly string[]).includes(day)
    );
  }

  return result;
}
