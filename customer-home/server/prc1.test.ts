import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockInvalidateCatalogCache, mockCaptureServerError, mockDocSet, mockAuditAdd } = vi.hoisted(() => ({
  mockInvalidateCatalogCache: vi.fn().mockResolvedValue(undefined),
  mockCaptureServerError: vi.fn().mockResolvedValue(undefined),
  mockDocSet: vi.fn().mockResolvedValue(undefined),
  mockAuditAdd: vi.fn().mockResolvedValue({ id: "audit-1" }),
}));

vi.mock("./db/catalogCache.js", () => ({
  invalidateCatalogCache: mockInvalidateCatalogCache,
}));

vi.mock("./_core/monitoring.js", () => ({
  captureServerError: mockCaptureServerError,
}));

let mockProductsList: any[] = [];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((col: string) => {
      if (col === "products") {
        return {
          get: vi.fn(async () => ({
            docs: mockProductsList.map((p) => ({
              id: p.id,
              data: () => p,
              ref: {
                set: mockDocSet,
              },
            })),
          })),
          doc: vi.fn((id: string) => ({
            get: vi.fn(async () => {
              const found = mockProductsList.find((p) => p.id === id);
              return { exists: Boolean(found), data: () => found };
            }),
            set: mockDocSet,
          })),
        };
      }
      if (col === "auditLogs") {
        return { add: mockAuditAdd };
      }
      if (col === "consultationRequests") {
        const query: any = {
          where: vi.fn(() => query),
          limit: vi.fn(() => query),
          get: vi.fn(async () => ({ docs: [] })),
        };
        return query;
      }
      return {
        doc: vi.fn(() => ({ get: vi.fn(async () => ({ exists: false })), set: mockDocSet })),
        add: mockAuditAdd,
      };
    }),
  },
}));

vi.mock("./db/pricingHistory.js", () => ({
  saveProductPriceHistory: vi.fn(async () => 2),
}));

vi.mock("./db/quoteOutdated.js", () => ({
  checkOutdatedLeads: vi.fn(async () => ({ outdatedCount: 0, updatedIds: [] })),
}));

import { importPriceTablesCsv } from "./db/pricingBulk.js";
import { expireDuePromotions } from "./db/pricingPromotions.js";

describe("PRC1: 가격 일괄·프로모션 만료 뒤 공개 캐시 무효화 검증", () => {
  const validCsv = [
    "productId,productName,channel,term,careType,monthlyFee,autoDebitIncluded,version",
    "p1,아이콘 정수기,general,60,visit,35000,true,1",
  ].join("\n");

  beforeEach(() => {
    vi.clearAllMocks();
    mockProductsList = [
      {
        id: "p1",
        name: "아이콘 정수기",
        priceTable: {
          version: 1,
          cells: {
            "general:60:visit": { monthlyFee: 30000, autoDebitIncluded: true },
          },
        },
      },
    ];
  });

  it("1. CSV 실제 적용 → invalidateCatalogCache 1회 호출", async () => {
    const res = await importPriceTablesCsv(validCsv, false, "admin");
    expect(res.success).toBe(true);
    expect(res.dryRun).toBe(false);
    expect(mockInvalidateCatalogCache).toHaveBeenCalledTimes(1);
    expect(mockCaptureServerError).not.toHaveBeenCalled();
  });

  it("2. CSV dryRun → invalidateCatalogCache 0회 호출", async () => {
    const res = await importPriceTablesCsv(validCsv, true, "admin");
    expect(res.success).toBe(true);
    expect(res.dryRun).toBe(true);
    expect(mockInvalidateCatalogCache).toHaveBeenCalledTimes(0);
    expect(mockCaptureServerError).not.toHaveBeenCalled();
  });

  it("3. CSV 유효 행 0건 → invalidateCatalogCache 0회 호출", async () => {
    // 3-a. 헤더만 있는 빈 CSV
    const emptyCsv = "productId,productName,channel,term,careType,monthlyFee\n";
    const resEmpty = await importPriceTablesCsv(emptyCsv, false, "admin");
    expect(resEmpty.validCount).toBe(0);
    expect(mockInvalidateCatalogCache).toHaveBeenCalledTimes(0);

    // 3-b. 오류 행만 있어 실제 쓰기가 없는 경우
    const badCsv = [
      "productId,productName,channel,term,careType,monthlyFee,autoDebitIncluded,version",
      "p_unknown,없는제품,general,60,visit,30000,true,1",
    ].join("\n");
    const resBad = await importPriceTablesCsv(badCsv, false, "admin");
    expect(resBad.success).toBe(false);
    expect(mockInvalidateCatalogCache).toHaveBeenCalledTimes(0);
  });

  it("4. CSV 무효화가 throw 해도 결과 success 그대로 & captureServerError 1회 호출", async () => {
    mockInvalidateCatalogCache.mockRejectedValueOnce(new Error("Redis cache invalidation error"));

    const res = await importPriceTablesCsv(validCsv, false, "admin");
    expect(res.success).toBe(true);
    expect(res.dryRun).toBe(false);
    expect(mockInvalidateCatalogCache).toHaveBeenCalledTimes(1);
    expect(mockCaptureServerError).toHaveBeenCalledTimes(1);
    expect(mockCaptureServerError).toHaveBeenCalledWith(
      expect.any(Error),
      { stage: "pricingBulk.invalidateCatalogCache" }
    );
  });

  it("5-a. 프로모션 만료 대상 있음 → invalidateCatalogCache 1회 호출", async () => {
    mockProductsList = [
      {
        id: "p1",
        name: "아이콘",
        promotions: [
          { id: "promo-1", name: "지난 할인", to: "2026-01-01T00:00:00.000Z", status: "active" },
        ],
      },
    ];

    const res = await expireDuePromotions(new Date("2026-10-17T00:00:00.000Z"), "admin");
    expect(res.expiredCount).toBe(1);
    expect(mockDocSet).toHaveBeenCalledTimes(1);
    expect(mockInvalidateCatalogCache).toHaveBeenCalledTimes(1);
  });

  it("5-b. 프로모션 만료 대상 없음 → invalidateCatalogCache 0회 호출", async () => {
    mockProductsList = [
      {
        id: "p1",
        name: "아이콘",
        promotions: [
          { id: "promo-2", name: "진행중 할인", to: "2099-01-01T00:00:00.000Z", status: "active" },
        ],
      },
    ];

    const res = await expireDuePromotions(new Date("2026-10-17T00:00:00.000Z"), "admin");
    expect(res.expiredCount).toBe(0);
    expect(mockDocSet).not.toHaveBeenCalled();
    expect(mockInvalidateCatalogCache).toHaveBeenCalledTimes(0);
  });
});
