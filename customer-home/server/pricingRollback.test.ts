import { describe, it, expect, vi, beforeEach } from "vitest";

const {
  mockUpdate,
  mockSet,
  mockHistGet,
  mockProdGet,
  mockSaveProductPriceHistory,
  mockCreateAuditLog,
  mockInvalidateCatalogCache,
  mockCheckOutdatedLeads,
} = vi.hoisted(() => ({
  mockUpdate: vi.fn(),
  mockSet: vi.fn(),
  mockHistGet: vi.fn(),
  mockProdGet: vi.fn(),
  mockSaveProductPriceHistory: vi.fn(),
  mockCreateAuditLog: vi.fn(),
  mockInvalidateCatalogCache: vi.fn(),
  mockCheckOutdatedLeads: vi.fn(),
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (col: string) => {
      if (col === "products") {
        return {
          doc: (prodId: string) => ({
            get: mockProdGet,
            update: mockUpdate,
            set: mockSet,
            collection: (subCol: string) => ({
              doc: (verId: string) => ({
                get: mockHistGet,
                set: mockSet,
                update: mockUpdate,
              }),
            }),
          }),
        };
      }
      return {
        doc: () => ({ get: vi.fn(), set: mockSet, update: mockUpdate }),
      };
    },
  },
}));

vi.mock("./db/pricingHistory.js", () => ({
  saveProductPriceHistory: mockSaveProductPriceHistory,
}));

vi.mock("./db.js", async (importOriginal) => {
  const actual = await importOriginal<Record<string, any>>();
  return {
    ...actual,
    createAuditLog: mockCreateAuditLog,
  };
});

vi.mock("./db/catalogCache.js", () => ({
  invalidateCatalogCache: mockInvalidateCatalogCache,
}));

vi.mock("./db/quoteOutdated.js", () => ({
  checkOutdatedLeads: mockCheckOutdatedLeads,
}));

import { pricingRollbackRouter } from "./routers/pricingRollback.js";

describe("pricingRollbackRouter.restoreProductPrice", () => {
  const presidentCaller = pricingRollbackRouter.createCaller({
    user: { id: "p-1", openId: "p-1", role: "president", email: "pres@coway.test" },
  } as any);

  const agentCaller = pricingRollbackRouter.createCaller({
    user: { id: "a-1", openId: "a-1", role: "agent", email: "agent@coway.test" },
  } as any);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("대표 호출 → products update 1회이고 이력 표(cells 그대로)+version newVer, set 호출 0회, saveProductPriceHistory 1회, createAuditLog 1회, invalidateCatalogCache 1회, checkOutdatedLeads 1회", async () => {
    mockHistGet.mockResolvedValue({
      exists: true,
      data: () => ({
        version: 2,
        priceTable: {
          version: 2,
          cells: {
            basic_36: { monthlyFee: 29900 },
          },
        },
      }),
    });
    mockProdGet.mockResolvedValue({
      exists: true,
      data: () => ({
        id: "prod-1",
        priceTable: { version: 5 },
      }),
    });
    mockSaveProductPriceHistory.mockResolvedValue(6);
    mockUpdate.mockResolvedValue(undefined);
    mockCreateAuditLog.mockResolvedValue(undefined);
    mockInvalidateCatalogCache.mockResolvedValue(undefined);
    mockCheckOutdatedLeads.mockResolvedValue(undefined);

    const res = await presidentCaller.restoreProductPrice({
      productId: "prod-1",
      version: 2,
    });

    expect(res).toEqual({ newVersion: 6 });
    expect(mockUpdate).toHaveBeenCalledTimes(1);
    const updateArg = mockUpdate.mock.calls[0][0];
    expect(updateArg.priceTable.cells).toEqual({
      basic_36: { monthlyFee: 29900 },
    });
    expect(updateArg.priceTable.version).toBe(6);
    expect(updateArg.priceTable.updatedBy).toBe("pres@coway.test");
    expect(mockSet).toHaveBeenCalledTimes(0);

    expect(mockSaveProductPriceHistory).toHaveBeenCalledTimes(1);
    expect(mockSaveProductPriceHistory).toHaveBeenCalledWith(
      "prod-1",
      expect.objectContaining({
        version: 5,
        cells: { basic_36: { monthlyFee: 29900 } },
      }),
      "pres@coway.test"
    );

    expect(mockCreateAuditLog).toHaveBeenCalledTimes(1);
    expect(mockCreateAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "pricing.product_restore",
        entityType: "product",
        entityId: "prod-1",
        beforeJson: { version: 5 },
        afterJson: { restoredFrom: 2, newVersion: 6 },
      })
    );

    expect(mockInvalidateCatalogCache).toHaveBeenCalledTimes(1);
    expect(mockCheckOutdatedLeads).toHaveBeenCalledTimes(1);
  });

  it("이력 없음 → NOT_FOUND·update 0회", async () => {
    mockHistGet.mockResolvedValue({ exists: false, data: () => undefined });

    await expect(
      presidentCaller.restoreProductPrice({ productId: "prod-1", version: 99 })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    expect(mockUpdate).toHaveBeenCalledTimes(0);
  });

  it("상담원(agent) → FORBIDDEN·update 0회", async () => {
    await expect(
      agentCaller.restoreProductPrice({ productId: "prod-1", version: 2 })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    expect(mockUpdate).toHaveBeenCalledTimes(0);
  });

  it("checkOutdatedLeads reject 해도 성공 반환", async () => {
    mockHistGet.mockResolvedValue({
      exists: true,
      data: () => ({
        version: 2,
        priceTable: { version: 2, cells: {} },
      }),
    });
    mockProdGet.mockResolvedValue({
      exists: true,
      data: () => ({
        id: "prod-1",
        priceTable: { version: 3 },
      }),
    });
    mockSaveProductPriceHistory.mockResolvedValue(4);
    mockCheckOutdatedLeads.mockRejectedValue(new Error("checkOutdatedLeads failed"));

    const res = await presidentCaller.restoreProductPrice({
      productId: "prod-1",
      version: 2,
    });

    expect(res).toEqual({ newVersion: 4 });
    expect(mockUpdate).toHaveBeenCalledTimes(1);
  });
});
