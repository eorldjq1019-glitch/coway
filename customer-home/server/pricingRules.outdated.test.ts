import { describe, it, expect, vi, beforeEach } from "vitest";

const { checkOutdatedLeads } = vi.hoisted(() => ({ checkOutdatedLeads: vi.fn() }));

vi.mock("firebase-admin/firestore", () => ({ Timestamp: { fromDate: (d: Date) => d } }));
vi.mock("./_core/firestore.js", () => {
  const doc = () => ({ set: vi.fn().mockResolvedValue(undefined) });
  return {
    firestore: {
      collection: () => ({ doc, add: vi.fn().mockResolvedValue(undefined) }),
    },
  };
});
vi.mock("./db/quoteOutdated.js", () => ({ checkOutdatedLeads }));

import { savePricingRulesHistory } from "./db/pricingHistory.js";

describe("savePricingRulesHistory 오래된 견적 갱신", () => {
  beforeEach(() => vi.clearAllMocks());

  it("저장 후 checkOutdatedLeads 를 1회 호출한다", async () => {
    checkOutdatedLeads.mockResolvedValue(undefined);
    const v = await savePricingRulesHistory({ version: 3 } as any, "tester");
    expect(v).toBe(4);
    expect(checkOutdatedLeads).toHaveBeenCalledTimes(1);
  });

  it("checkOutdatedLeads 가 reject 해도 새 버전을 반환한다", async () => {
    checkOutdatedLeads.mockRejectedValue(new Error("boom"));
    const v = await savePricingRulesHistory({ version: 5 } as any, "tester");
    expect(v).toBe(6);
  });
});
