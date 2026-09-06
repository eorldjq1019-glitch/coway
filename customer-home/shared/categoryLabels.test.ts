import { describe, it, expect } from "vitest";
import { CATEGORY_LABELS, getCategoryLabel } from "./categoryLabels";
import {
  CATEGORY_LABELS as PARTNERS_CATEGORY_LABELS,
  getCategoryLabel as getPartnersCategoryLabel,
} from "../../partners-recruiting/shared/categoryLabels";

describe("categoryLabels (customer-home)", () => {
  it("onebody slug maps to '원바디 매트리스'", () => {
    expect(getCategoryLabel("onebody")).toBe("원바디 매트리스");
    expect(CATEGORY_LABELS.onebody).toBe("원바디 매트리스");
  });

  it("customer-home and partners categoryLabels exports are deep-equal", () => {
    expect(CATEGORY_LABELS).toEqual(PARTNERS_CATEGORY_LABELS);
    expect(getCategoryLabel("purifier")).toBe(getPartnersCategoryLabel("purifier"));
    expect(getCategoryLabel("onebody")).toBe(getPartnersCategoryLabel("onebody"));
  });
});
