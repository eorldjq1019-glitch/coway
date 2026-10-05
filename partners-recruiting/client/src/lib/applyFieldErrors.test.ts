import { describe, expect, it } from "vitest";
import { fieldErrorsFromServer } from "./applyFieldErrors";

describe("fieldErrorsFromServer", () => {
  const knownFields = ["name", "phone", "preferredTime", "preferredTimeSlot", "preferredContactMethod", "consent"] as const;

  it("undefined -> {}", () => {
    expect(fieldErrorsFromServer(undefined, knownFields)).toEqual({});
  });

  it('"phone"(문자열) -> {}', () => {
    expect(fieldErrorsFromServer("phone", knownFields)).toEqual({});
  });

  it('["phone","zzz"] -> {phone: ...} 만', () => {
    expect(fieldErrorsFromServer(["phone", "zzz"], knownFields)).toEqual({
      phone: "입력값을 확인해 주세요.",
    });
  });

  it('["phone","phone"] -> 키 1개', () => {
    const res = fieldErrorsFromServer(["phone", "phone"], knownFields);
    expect(res).toEqual({
      phone: "입력값을 확인해 주세요.",
    });
    expect(Object.keys(res)).toHaveLength(1);
  });

  it("빈 배열 -> {}", () => {
    expect(fieldErrorsFromServer([], knownFields)).toEqual({});
  });
});
