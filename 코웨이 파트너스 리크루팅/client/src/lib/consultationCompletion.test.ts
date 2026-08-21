import { describe, expect, it } from "vitest";
import { getCompletionGuide, getCompletionTimeLabel } from "./consultationCompletion";

describe("consultation completion guidance", () => {
  it("returns a tailored guide for each supported contact method", () => {
    expect(getCompletionGuide("전화").title).toContain("전화");
    expect(getCompletionGuide("문자 메시지").title).toContain("문자 메시지");
    expect(getCompletionGuide("카카오톡").title).toContain("카카오톡");
  });

  it("uses a safe default for an unknown query value and a fallback time label", () => {
    expect(getCompletionGuide("email").method).toBe("전화");
    expect(getCompletionTimeLabel(null)).toBe("선택하신 시간대");
  });
});
