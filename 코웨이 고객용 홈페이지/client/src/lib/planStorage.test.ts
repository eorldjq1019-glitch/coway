import { describe, expect, it } from "vitest";
import { parseStoredRentalPlan } from "./planStorage";

describe("parseStoredRentalPlan", () => {
  const productIds = ["water-purifier", "bidet"];
  const terms = ["3년", "5년"];
  const budgets = ["2만원대", "3만원대"];

  it("restores valid saved selections while discarding unavailable products", () => {
    const result = parseStoredRentalPlan(JSON.stringify({ productIds: ["water-purifier", "removed-product"], term: "5년", budget: "3만원대", savedAt: "2026-08-14T00:00:00.000Z" }), productIds, terms, budgets);
    expect(result).toEqual({ productIds: ["water-purifier"], term: "5년", budget: "3만원대", savedAt: "2026-08-14T00:00:00.000Z" });
  });

  it("returns null for corrupt or incompatible saved plans", () => {
    expect(parseStoredRentalPlan("not-json", productIds, terms, budgets)).toBeNull();
    expect(parseStoredRentalPlan(JSON.stringify({ productIds: ["bidet"], term: "9년", budget: "3만원대", savedAt: "x" }), productIds, terms, budgets)).toBeNull();
  });
});
