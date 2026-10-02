import { describe, expect, it } from "vitest";
import { resolveStaffSelectValue } from "./staffSelect";

describe("resolveStaffSelectValue 검증", () => {
  const staff = [
    { id: "doc-u1", openId: "open-u1" },
    { id: "doc-u2", openId: "open-u2" },
    { id: "doc-u3" }, // openId 없음
  ];

  it("직원의 openId와 일치하면 그 openId를 반환한다", () => {
    expect(resolveStaffSelectValue("open-u1", staff)).toBe("open-u1");
  });

  it("직원의 문서 id와 일치하면 직원의 openId로 변환하여 반환한다", () => {
    expect(resolveStaffSelectValue("doc-u2", staff)).toBe("open-u2");
  });

  it("빈 값(null, undefined, 빈 문자열)이면 빈 문자열을 반환한다", () => {
    expect(resolveStaffSelectValue(null, staff)).toBe("");
    expect(resolveStaffSelectValue(undefined, staff)).toBe("");
    expect(resolveStaffSelectValue("", staff)).toBe("");
    expect(resolveStaffSelectValue("   ", staff)).toBe("");
  });

  it("목록에 없는 값이면 빈 문자열을 반환한다", () => {
    expect(resolveStaffSelectValue("non-existent-user", staff)).toBe("");
  });

  it("openId 필드가 없는 직원은 문서 id로 폴백한다", () => {
    expect(resolveStaffSelectValue("doc-u3", staff)).toBe("doc-u3");
  });
});
