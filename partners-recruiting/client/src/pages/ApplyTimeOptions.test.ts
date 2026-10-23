import { describe, it, expect } from "vitest";
import {
  timeOptions,
  weekdayOptions,
  sanitizePreferenceDraft,
} from "./ApplyTimeOptions";

describe("ApplyTimeOptions - PL-C25 operating hours alignment", () => {
  it("선택지 라벨 및 슬롯에 '6시 이후'·'주말'·'평일 저녁'이 없다", () => {
    const allLabels = timeOptions.map((t) => t.label);
    const allSlots = timeOptions.flatMap((t) => t.slots);

    expect(allLabels.some((l) => l.includes("6시 이후") || l.includes("주말"))).toBe(false);
    expect(allSlots.some((s) => s.includes("6시 이후") || s.includes("주말") || s.includes("저녁"))).toBe(false);

    expect(allLabels).toEqual([
      "오전 9시~12시",
      "오후 12시~3시",
      "오후 3시~5시",
      "시간 조율 희망",
    ]);

    expect(timeOptions.find((t) => t.label === "오후 3시~5시")?.slots).toEqual([
      "오후 3시~4시",
      "오후 4시~5시",
    ]);

    expect(timeOptions.find((t) => t.label === "시간 조율 희망")?.slots).toEqual([
      "평일 중 편한 시간",
    ]);
  });

  it("상담 가능 요일 선택지에 토·일이 없다 (월~금만 노출)", () => {
    expect(weekdayOptions).toEqual(["월", "화", "수", "목", "금"]);
    expect(weekdayOptions.includes("토" as any)).toBe(false);
    expect(weekdayOptions.includes("일" as any)).toBe(false);
  });

  it("초안에 '오후 6시 이후'·'주말 오전'·요일 ['토']가 있으면 복원 시 빈 값 및 제거", () => {
    const dirtyDraft = {
      preferredTime: "오후 6시 이후",
      preferredTimeSlot: "오후 6시~7시",
      preferredDays: ["월", "토", "일"],
      preferredContactMethod: "전화" as const,
    };

    const cleaned = sanitizePreferenceDraft(dirtyDraft);
    expect(cleaned.preferredTime).toBe("");
    expect(cleaned.preferredTimeSlot).toBe("");
    expect(cleaned.preferredDays).toEqual(["월"]);
    expect(cleaned.preferredContactMethod).toBe("전화");
  });

  it("유효한 희망 시간대이지만 슬롯이 구버전('주말 오전')인 경우 슬롯만 초기화한다", () => {
    const dirtySlotDraft = {
      preferredTime: "시간 조율 희망",
      preferredTimeSlot: "주말 오전",
      preferredDays: ["수", "일"],
    };

    const cleaned = sanitizePreferenceDraft(dirtySlotDraft);
    expect(cleaned.preferredTime).toBe("시간 조율 희망");
    expect(cleaned.preferredTimeSlot).toBe("");
    expect(cleaned.preferredDays).toEqual(["수"]);
  });

  it("정상적인 최신 초안은 그대로 유지된다", () => {
    const validDraft = {
      preferredTime: "오전 9시~12시",
      preferredTimeSlot: "오전 9시~10시",
      preferredDays: ["월", "화", "금"],
      preferredContactMethod: "카카오톡" as const,
    };

    const cleaned = sanitizePreferenceDraft(validDraft);
    expect(cleaned).toEqual(validDraft);
  });
});
