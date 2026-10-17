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

  describe("PRC1B: 부분 실패 시 무효화 및 프로모션 무효화 비차단 검증", () => {
    const multiCsv = [
      "productId,productName,channel,term,careType,monthlyFee,autoDebitIncluded,version",
      "p1,제품1,general,60,visit,31000,true,1",
      "p2,제품2,general,60,visit,32000,true,1",
      "p3,제품3,general,60,visit,33000,true,1",
    ].join("\n");

    beforeEach(() => {
      mockProductsList = [
        { id: "p1", name: "제품1", priceTable: { version: 1, cells: {} } },
        { id: "p2", name: "제품2", priceTable: { version: 1, cells: {} } },
        { id: "p3", name: "제품3", priceTable: { version: 1, cells: {} } },
      ];
    });

    it("6-a. 3제품 중 2번째 set 이 throw → 무효화 1회 + 원래 오류가 그대로 throw", async () => {
      let callCount = 0;
      mockDocSet.mockImplementation(async () => {
        callCount++;
        if (callCount === 2) {
          throw new Error("Firestore set failure on p2");
        }
      });

      await expect(importPriceTablesCsv(multiCsv, false, "admin")).rejects.toThrow(
        "Firestore set failure on p2"
      );
      expect(mockInvalidateCatalogCache).toHaveBeenCalledTimes(1);
    });

    it("6-b. 첫 set 부터 throw → 무효화 0회 + 원래 오류 throw", async () => {
      mockDocSet.mockRejectedValueOnce(new Error("Firestore set failure on p1"));

      await expect(importPriceTablesCsv(multiCsv, false, "admin")).rejects.toThrow(
        "Firestore set failure on p1"
      );
      expect(mockInvalidateCatalogCache).toHaveBeenCalledTimes(0);
    });

    it("7. 프로모션 무효화 reject → 결과 정상 반환 & captureServerError 1회", async () => {
      mockProductsList = [
        {
          id: "p1",
          name: "아이콘",
          promotions: [
            { id: "promo-1", name: "지난 할인", to: "2026-01-01T00:00:00.000Z", status: "active" },
          ],
        },
      ];
      mockInvalidateCatalogCache.mockRejectedValueOnce(new Error("CatalogCache Redis timeout"));

      const res = await expireDuePromotions(new Date("2026-10-17T00:00:00.000Z"), "admin");
      expect(res.expiredCount).toBe(1);
      expect(mockInvalidateCatalogCache).toHaveBeenCalledTimes(1);
      expect(mockCaptureServerError).toHaveBeenCalledTimes(1);
      expect(mockCaptureServerError).toHaveBeenCalledWith(
        expect.any(Error),
        { stage: "pricingPromotions.invalidateCatalogCache" }
      );
    });
  });
});

