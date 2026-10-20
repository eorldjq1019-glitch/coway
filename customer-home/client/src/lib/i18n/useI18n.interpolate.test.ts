import { describe, it, expect } from "vitest";
import { interpolate } from "./useI18n";

describe("useI18n interpolate", () => {
  it("interpolates {{days}} correctly with number", () => {
    const result = interpolate("다음 초기화까지 {{days}}일", { days: 12 });
    expect(result).toBe("다음 초기화까지 12일");
  });

  it("interpolates {days} correctly with number", () => {
    const result = interpolate("다음 초기화까지 {days}일", { days: 12 });
    expect(result).toBe("다음 초기화까지 12일");
  });

  it("interpolates mixed {{days}} and {days} in the same string", () => {
    const result = interpolate("초기화까지 {{days}}일 (남은 기간: {days}일)", { days: 12 });
    expect(result).toBe("초기화까지 12일 (남은 기간: 12일)");
  });

  it("leaves unprovided variable placeholders intact for both double and single braces", () => {
    const template = "남은 일수: {{days}}일, 상태: {{status}}, 코드: {code}";
    const result = interpolate(template, { days: 12 });
    expect(result).toBe("남은 일수: 12일, 상태: {{status}}, 코드: {code}");
  });

  it("returns original template when vars is undefined", () => {
    expect(interpolate("{{days}}일 {info}")).toBe("{{days}}일 {info}");
  });
});
