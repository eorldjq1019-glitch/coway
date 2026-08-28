import { describe, it, expect } from "vitest";
import { getHappyCallUrgency } from "./adminHappyCallQueueCalc";

describe("getHappyCallUrgency", () => {
  it("marks D+3 or higher as urgent with red colors", () => {
    const result = getHappyCallUrgency(3);
    expect(result.isUrgent).toBe(true);
    expect(result.textColor).toBe("#b91c1c");
    expect(result.bgColor).toBe("#fee2e2");
    expect(result.label).toBe("설치 D+3일 (골든타임)");
  });

  it("marks less than D+3 as warning with amber colors", () => {
    const result = getHappyCallUrgency(2);
    expect(result.isUrgent).toBe(false);
    expect(result.textColor).toBe("#d97706");
    expect(result.bgColor).toBe("#fef3c7");
    expect(result.label).toBe("설치 D+2일 (골든타임)");
  });
});
