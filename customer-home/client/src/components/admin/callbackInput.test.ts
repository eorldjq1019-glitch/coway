import { describe, it, expect } from "vitest";
import { toCallbackIso, isFutureCallback } from "./callbackInput";

describe("callbackInput", () => {
  it("KST 로 해석해 UTC ISO 로 변환", () => {
    expect(toCallbackIso("2026-10-14T15:30")).toBe("2026-10-14T06:30:00.000Z");
  });
  it("빈 값·형식 오류는 null", () => {
    expect(toCallbackIso("")).toBeNull();
    expect(toCallbackIso("abc")).toBeNull();
  });
  it("과거는 false, 미래는 true", () => {
    const now = Date.parse("2026-10-13T00:00:00.000Z");
    expect(isFutureCallback("2026-10-12T00:00:00.000Z", now)).toBe(false);
    expect(isFutureCallback("2026-10-14T00:00:00.000Z", now)).toBe(true);
  });
});
