import { describe, it, expect, vi, beforeEach } from "vitest";

const docData = vi.fn();

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      where: vi.fn(() => ({
        limit: vi.fn(() => ({
          get: vi.fn(async () => ({ empty: false, docs: [{ id: "doc-1", data: docData }] })),
        })),
      })),
    })),
  },
}));

import { getActiveSharedRentalPlan } from "./business.sharedPlan.js";

const future = new Date(Date.now() + 24 * 60 * 60 * 1000);

describe("getActiveSharedRentalPlan", () => {
  beforeEach(() => docData.mockReset());

  it("저장된 careType·channel·items·snapshot 을 돌려준다(공유 페이지에서 사라지지 않음)", async () => {
    const items = [{ productId: "p1", careType: "visit", channel: "general", term: 60 }];
    const snapshot = { items, savedAt: "2026-10-05" };
    docData.mockReturnValue({
      token: "abc123defg", productIds: ["p1"], term: "60", budget: "", monthlyTotal: 31900,
      brandMessage: "", expiresAt: future, createdAt: new Date(),
      careType: "visit", channel: "special", items, snapshot,
    });
    const plan = await getActiveSharedRentalPlan("abc123defg");
    expect(plan?.careType).toBe("visit");
    expect(plan?.channel).toBe("special");
    expect(plan?.items).toEqual(items);
    expect(plan?.snapshot).toEqual(snapshot);
  });

  it("허용 밖 값은 버린다", async () => {
    docData.mockReturnValue({
      token: "abc123defg", productIds: [], term: "", budget: "", monthlyTotal: 0, brandMessage: "",
      expiresAt: future, createdAt: new Date(), careType: "hack", channel: 1, items: "not-array",
    });
    const plan = await getActiveSharedRentalPlan("abc123defg");
    expect(plan?.careType).toBeUndefined();
    expect(plan?.channel).toBeUndefined();
    expect(plan?.items).toBeUndefined();
  });

  it("만료된 공유는 null", async () => {
    docData.mockReturnValue({ token: "abc123defg", expiresAt: new Date(Date.now() - 1000) });
    expect(await getActiveSharedRentalPlan("abc123defg")).toBeNull();
  });
});
