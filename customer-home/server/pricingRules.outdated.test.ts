import { describe, it, expect, vi, beforeEach } from "vitest";

const { checkOutdatedLeads, mockState } = vi.hoisted(() => ({
  checkOutdatedLeads: vi.fn(),
  mockState: { currentVersion: 1 },
}));

vi.mock("firebase-admin/firestore", () => {
  class MockTimestamp {
    static fromDate(d: Date) { return new MockTimestamp(d); }
    constructor(public date: Date = new Date()) {}
  }
  return {
    Timestamp: MockTimestamp,
    FieldValue: { delete: vi.fn(() => ({ _method: "delete" })) },
  };
});

vi.mock("./_core/firestore.js", () => {
  const doc = () => ({
    id: "auto-id",
    set: vi.fn().mockResolvedValue(undefined),
    get: vi.fn(async () => ({
      exists: true,
      data: () => ({ version: mockState.currentVersion }),
    })),
  });
  return {
    firestore: {
      collection: () => ({ doc, add: vi.fn().mockResolvedValue(undefined) }),
      runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
        const tx = {
          get: vi.fn(async () => ({
            exists: true,
            data: () => ({ version: mockState.currentVersion }),
          })),
          set: vi.fn(),
          create: vi.fn(),
          delete: vi.fn(),
        };
        return cb(tx);
      }),
    },
  };
});
vi.mock("./db/quoteOutdated.js", () => ({ checkOutdatedLeads }));

import { savePricingRulesHistory } from "./db/pricingHistory.js";

describe("savePricingRulesHistory 오래된 견적 갱신", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockState.currentVersion = 1;
  });

  it("저장 후 checkOutdatedLeads 를 1회 호출한다", async () => {
    mockState.currentVersion = 3;
    checkOutdatedLeads.mockResolvedValue(undefined);
    const v = await savePricingRulesHistory({ version: 3 } as any, "tester");
    expect(v).toBe(4);
    expect(checkOutdatedLeads).toHaveBeenCalledTimes(1);
  });

  it("checkOutdatedLeads 가 reject 해도 새 버전을 반환한다", async () => {
    mockState.currentVersion = 5;
    checkOutdatedLeads.mockRejectedValue(new Error("boom"));
    const v = await savePricingRulesHistory({ version: 5 } as any, "tester");
    expect(v).toBe(6);
  });
});
