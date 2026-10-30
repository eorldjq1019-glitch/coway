import { describe, it, expect } from "vitest";
import {
  timeOptions,
  weekdayOptions,
  sanitizePreferenceDraft,
} from "./ApplyTimeOptions";

describe("ApplyTimeOptions - PL-C25 operating hours alignment", () => {
  it("선택지 라벨에 '6시 이후'·'주말'·'평일 저녁'이 없다", () => {
    const allLabels = timeOptions.map((t) => t.label);

    expect(allLabels.some((l) => l.includes("6시 이후") || l.includes("주말"))).toBe(false);

    expect(allLabels).toEqual([
      "오전 9시~12시",
      "오후 12시~3시",
      "오후 3시~5시",
      "시간 조율 희망",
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
      preferredDays: ["월", "토", "일"],
      preferredContactMethod: "전화" as const,
    };

    const cleaned = sanitizePreferenceDraft(dirtyDraft);
    expect(cleaned.preferredTime).toBe("");
    expect(cleaned.preferredDays).toEqual(["월"]);
    expect(cleaned.preferredContactMethod).toBe("전화");
  });

  it("옛 임시저장에 preferredTimeSlot이 있어도 무시되고 오류 없음", () => {
    const legacyDraft = {
      preferredTime: "시간 조율 희망",
      preferredTimeSlot: "주말 오전",
      preferredDays: ["수", "일"],
    };

    const cleaned = sanitizePreferenceDraft(legacyDraft);
    expect(cleaned.preferredTime).toBe("시간 조율 희망");
    expect(cleaned.preferredDays).toEqual(["수"]);
    expect((cleaned as any).preferredTimeSlot).toBeUndefined();
  });

  it("정상적인 최신 초안은 그대로 유지된다", () => {
    const validDraft = {
      preferredTime: "오전 9시~12시",
      preferredDays: ["월", "화", "금"],
      preferredContactMethod: "카카오톡" as const,
    };

    const cleaned = sanitizePreferenceDraft(validDraft);
    expect(cleaned).toEqual(validDraft);
  });
});
