import { describe, it, expect } from "vitest";
import { isSingleHousehold, getCareModeRecommendation } from "./careModeSelectionCalc";

describe("careModeSelectionCalc", () => {
  it("identifies single households by keywords", () => {
    expect(isSingleHousehold("1인 가구")).toBe(true);
    expect(isSingleHousehold("원룸 직장인")).toBe(true);
    expect(isSingleHousehold("오피스텔 룸")).toBe(true);
  });

  it("identifies multi-person households", () => {
    expect(isSingleHousehold("4인 아파트")).toBe(false);
    expect(isSingleHousehold("신혼부부")).toBe(false);
  });

  it("returns correct recommendation text", () => {
    expect(getCareModeRecommendation("1인 가구")).toBe("1인가구 자가관리 추천");
    expect(getCareModeRecommendation("4인 아파트")).toBe("다인가구 방문케어 추천");
  });
});
