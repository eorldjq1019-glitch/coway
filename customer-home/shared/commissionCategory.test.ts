import { describe, it, expect } from "vitest";
import {
  COMMISSION_CATEGORY_ALIASES,
  toCommissionCategory,
} from "./commissionCategory.js";

describe("commissionCategory", () => {
  it("maps 인덕션 to 전기레인지", () => {
    expect(toCommissionCategory("인덕션")).toBe("전기레인지");
    expect(COMMISSION_CATEGORY_ALIASES["인덕션"]).toBe("전기레인지");
  });

  it("maps 원바디 매트리스 to 원바디", () => {
    expect(toCommissionCategory("원바디 매트리스")).toBe("원바디");
    expect(COMMISSION_CATEGORY_ALIASES["원바디 매트리스"]).toBe("원바디");
  });

  it("maps 의류관리기 to 의류청정기 via resolveCategoryAlias", () => {
    expect(toCommissionCategory("의류관리기")).toBe("의류청정기");
  });

  it("maps 정수기 to 정수기 (unaltered)", () => {
    expect(toCommissionCategory("정수기")).toBe("정수기");
  });

  it("maps empty string, null, undefined to empty string", () => {
    expect(toCommissionCategory("")).toBe("");
    expect(toCommissionCategory(null)).toBe("");
    expect(toCommissionCategory(undefined)).toBe("");
  });
});
