import { describe, it, expect } from "vitest";
import { displayModel } from "./displayModel";

describe("displayModel (PL-PX1 #4)", () => {
  it("언더스코어 뒤 접미사를 잘라낸다", () => {
    expect(displayModel("CHPI-620L_BLACKV2")).toBe("CHPI-620L");
    expect(displayModel("BA-36A_WH")).toBe("BA-36A");
  });

  it("언더스코어가 없으면 원본 그대로 반환한다", () => {
    expect(displayModel("CHP-7211N")).toBe("CHP-7211N");
    expect(displayModel("AP-1019D")).toBe("AP-1019D");
  });

  it("공백을 정리하고 빈 값/null/undefined는 빈 문자열을 반환한다", () => {
    expect(displayModel("")).toBe("");
    expect(displayModel("   ")).toBe("");
    expect(displayModel(null)).toBe("");
    expect(displayModel(undefined)).toBe("");
    expect(displayModel("  CHP-7211N_VER1  ")).toBe("CHP-7211N");
  });
});
