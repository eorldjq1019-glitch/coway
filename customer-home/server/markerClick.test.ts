import { describe, it, expect, vi } from "vitest";

const countOf = (n: number) => ({ where: () => countOf(n), count: () => ({ get: async () => ({ data: () => ({ count: n }) }) }) });

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { serverTimestamp: () => "ts" },
  Timestamp: { fromDate: (d: Date) => d },
}));

vi.mock("../server/_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => {
      if (name === "markerClickEvents") return countOf(1);
      if (name === "analytics_events") {
        const docs = ["marker_click", "marker_click", "marker_click", "page_view"].map((n) => ({ data: () => ({ name: n }) }));
        return { where: () => ({ limit: () => ({ get: async () => ({ docs }) }) }) };
      }
      return countOf(0);
    },
  },
}));

import { getConversionFunnelStats } from "./db/catalogStats";

describe("getConversionFunnelStats markerClicks", () => {
  it("markerClickEvents 1건 + analytics marker_click 3건 = 4, 다른 이름은 세지 않는다", async () => {
    const r = await getConversionFunnelStats("week");
    expect(r.markerClicks).toBe(4);
  });
});
