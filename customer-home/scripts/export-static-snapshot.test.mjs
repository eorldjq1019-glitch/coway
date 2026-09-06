import { describe, it, expect, vi } from "vitest";

vi.mock("../server/_core/firestore.js", () => ({
  firestore: {
    collection: (name) => {
      if (name === "products") {
        return {
          limit: () => ({
            get: async () => ({
              empty: false,
              docs: [
                {
                  data: () => ({
                    category: "water-test",
                    categoryName: "정수기 테스트",
                    monthlyFee: 31900,
                    status: "active",
                    // registrationFee deliberately omitted
                  }),
                },
              ],
            }),
          }),
        };
      }
      return {
        doc: () => ({
          get: async () => ({ exists: false, data: () => null }),
        }),
      };
    },
  },
}));

describe("HOTFIX9-D0: export-static-snapshot registration fee key absence", () => {
  it("등록비 없는 입력 → 키 부재", async () => {
    const { exportStaticSnapshot } = await import("./export-static-snapshot.mjs");
    const snapshot = await exportStaticSnapshot();
    const item = snapshot.priceRanges.find((p) => p.category === "water-test");
    expect(item).toBeDefined();
    expect(Object.prototype.hasOwnProperty.call(item, "registrationFee")).toBe(false);
    expect("registrationFee" in item).toBe(false);
  });
});
