import { describe, it, expect } from "vitest";
import { CATEGORY_LABELS, getCategoryLabel } from "./categoryLabels";
import {
  CATEGORY_LABELS as CUSTOMER_CATEGORY_LABELS,
  getCategoryLabel as getCustomerCategoryLabel,
} from "../../customer-home/shared/categoryLabels";

describe("categoryLabels (partners-recruiting)", () => {
  it("onebody slug maps to '원바디 매트리스'", () => {
    expect(getCategoryLabel("onebody")).toBe("원바디 매트리스");
    expect(CATEGORY_LABELS.onebody).toBe("원바디 매트리스");
  });

  it("partners and customer-home categoryLabels exports are deep-equal", () => {
    expect(CATEGORY_LABELS).toEqual(CUSTOMER_CATEGORY_LABELS);
    expect(getCategoryLabel("purifier")).toBe(getCustomerCategoryLabel("purifier"));
    expect(getCategoryLabel("onebody")).toBe(getCustomerCategoryLabel("onebody"));
  });
});
