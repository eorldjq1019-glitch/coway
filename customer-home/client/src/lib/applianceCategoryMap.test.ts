import { describe, it, expect } from "vitest";
import {
  getApplianceForCategory,
  getCategoriesForAppliance,
  isApplianceMatch,
  filterAndSortInductionProducts,
} from "./applianceCategoryMap";

describe("applianceCategoryMap and filterAndSortInductionProducts (C3)", () => {
  it("maps categories and appliances correctly", () => {
    expect(getApplianceForCategory("전기레인지")).toBe("induction");
    expect(getApplianceForCategory("정수기")).toBe("purifier");
    expect(getCategoriesForAppliance("induction")).toContain("전기레인지");
    expect(isApplianceMatch("induction", "전기레인지")).toBe(true);
    expect(isApplianceMatch("induction", "정수기")).toBe(false);
  });

  it("sorts genuine induction products ahead of CUP-30KS", () => {
    const rawList = [
      { name: "S 인덕션", displayName: "S 인덕션", modelCodes: ["CUP-30KS"] },
      { name: "W 인덕션 프로", displayName: "W 인덕션 프로", modelCodes: ["CIP-31WGS"] },
      { name: "노블 인덕션 All-Free 4구", displayName: "노블 인덕션 All-Free 4구", modelCodes: ["CIR-F41BS"] },
    ];

    const sorted = filterAndSortInductionProducts(rawList);
    expect(sorted[0]?.modelCodes?.[0]).toBe("CIP-31WGS");
    expect(sorted[1]?.modelCodes?.[0]).toBe("CIR-F41BS");
    expect(sorted[2]?.modelCodes?.[0]).toBe("CUP-30KS");
  });

  it("prioritizes displayName containing '인덕션|전기레인지|하이라이트'", () => {
    const rawList = [
      { name: "빌트인 기타기기", displayName: "빌트인 부자재" },
      { name: "프라임 하이라이트 3구", displayName: "프라임 하이라이트 3구" },
      { name: "노블 전기레인지", displayName: "노블 전기레인지" },
    ];

    const sorted = filterAndSortInductionProducts(rawList);
    expect(sorted[0]?.displayName).toMatch(/하이라이트|전기레인지/);
    expect(sorted[1]?.displayName).toMatch(/하이라이트|전기레인지/);
    expect(sorted[2]?.displayName).toBe("빌트인 부자재");
  });
});