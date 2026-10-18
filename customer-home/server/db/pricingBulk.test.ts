import { describe, expect, it, vi, beforeEach } from "vitest";
import { importPriceTablesCsv } from "./pricingBulk.js";

const mockSet = vi.fn().mockResolvedValue(undefined);
let mockProducts: any[] = [];

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((col: string) => {
      if (col === "products") {
        return {
          get: vi.fn().mockImplementation(async () => ({
            docs: mockProducts.map((p) => ({
              id: p.id,
              data: () => p,
            })),
          })),
          doc: vi.fn((_id: string) => ({
            set: mockSet,
          })),
        };
      }
      return { doc: vi.fn(() => ({ set: mockSet })) };
    }),
  },
}));

vi.mock("./pricingHistory.js", () => ({
  saveProductPriceHistory: vi.fn().mockResolvedValue(2),
}));

vi.mock("./catalogCache.js", () => ({
  invalidateCatalogCache: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./quoteOutdated.js", () => ({
  checkOutdatedLeads: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../_core/monitoring.js", () => ({
  captureServerError: vi.fn(),
}));

describe("pricingBulk - PB1 cell preservation", () => {
  const initialProduct = {
    id: "p1",
    name: "정수기",
    priceTable: {
      version: 1,
      cells: {
        "general:36:visit": {
          monthlyFee: 50000,
          listFee: 52900,
          promoFee: 45000,
          promoMonths: 12,
        },
        "general:60:self": {
          monthlyFee: 30000,
        },
      },
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockProducts = [JSON.parse(JSON.stringify(initialProduct))];
  });

  it("preserves listFee, promoFee, promoMonths when updating monthlyFee and keeps other cells intact", async () => {
    const csv = [
      "productId,productName,channel,term,careType,monthlyFee,autoDebitIncluded",
      "p1,정수기,general,36,visit,51000,false",
    ].join("\n");

    const res = await importPriceTablesCsv(csv, false, "admin");
    expect(res.success).toBe(true);
    expect(mockSet).toHaveBeenCalledTimes(1);

    const callArg = mockSet.mock.calls[0]?.[0];
    const cells = callArg?.priceTable?.cells;
    expect(cells?.["general:36:visit"]).toEqual({
      monthlyFee: 51000,
      listFee: 52900,
      promoFee: 45000,
      promoMonths: 12,
    });
    expect(cells?.["general:60:self"]).toEqual({
      monthlyFee: 30000,
    });
  });

  it("creates new cell with only monthlyFee when cell did not exist", async () => {
    const csv = [
      "productId,productName,channel,term,careType,monthlyFee,autoDebitIncluded",
      "p1,정수기,general,72,visit,40000,false",
    ].join("\n");

    const res = await importPriceTablesCsv(csv, false, "admin");
    expect(res.success).toBe(true);
    expect(mockSet).toHaveBeenCalledTimes(1);

    const callArg = mockSet.mock.calls[0]?.[0];
    const cells = callArg?.priceTable?.cells;
    expect(cells?.["general:72:visit"]).toEqual({
      monthlyFee: 40000,
    });
  });

  it("preserves other fields when same cell appears twice in CSV, keeping last fee", async () => {
    const csv = [
      "productId,productName,channel,term,careType,monthlyFee,autoDebitIncluded",
      "p1,정수기,general,36,visit,51000,false",
      "p1,정수기,general,36,visit,52000,false",
    ].join("\n");

    const res = await importPriceTablesCsv(csv, false, "admin");
    expect(res.success).toBe(true);
    expect(mockSet).toHaveBeenCalledTimes(1);

    const callArg = mockSet.mock.calls[0]?.[0];
    const cells = callArg?.priceTable?.cells;
    expect(cells?.["general:36:visit"]).toEqual({
      monthlyFee: 52000,
      listFee: 52900,
      promoFee: 45000,
      promoMonths: 12,
    });
  });

  it("does not call firestore set when dryRun is true", async () => {
    const csv = [
      "productId,productName,channel,term,careType,monthlyFee,autoDebitIncluded",
      "p1,정수기,general,36,visit,51000,false",
    ].join("\n");

    const res = await importPriceTablesCsv(csv, true, "admin");
    expect(res.success).toBe(true);
    expect(res.dryRun).toBe(true);
    expect(mockSet).not.toHaveBeenCalled();
  });
});
