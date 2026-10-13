import { describe, expect, it } from "vitest";
import { careLabel, defaultCareType, visibleCareTypes } from "./careTypeVisibility";

const both = [{ type: "visit" as const }, { type: "self" as const }];

describe("careTypeVisibility", () => {
  it("꺼짐: self 숨김, 기본 visit", () => {
    expect(visibleCareTypes(both, false).map((c) => c.type)).toEqual(["visit"]);
    expect(defaultCareType(both, false)).toBe("visit");
  });
  it("켜짐: 둘 다, 기본 self, 라벨", () => {
    expect(visibleCareTypes(both, true)).toHaveLength(2);
    expect(defaultCareType(both, true)).toBe("self");
    expect(careLabel("self", "셀프관리", true)).toBe("셀프관리(필터 택배)");
    expect(careLabel("visit", "방문관리", true)).toBe("방문관리");
  });
  it("self 만 있으면 꺼져도 그대로", () => {
    const only = [{ type: "self" as const }];
    expect(visibleCareTypes(only, false)).toEqual(only);
    expect(defaultCareType(only, false)).toBe("self");
  });
});
