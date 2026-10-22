import { describe, it, expect, vi, beforeEach } from "vitest";
import { FieldValue } from "firebase-admin/firestore";

const mockBatchUpdate = vi.fn();
const mockBatchSet = vi.fn();
const mockBatchDelete = vi.fn();
const mockBatchCommit = vi.fn(async () => {});

const mockInvalidateCatalogCache = vi.fn(async () => {});
const mockSaveProductPriceHistory = vi.fn(async (_id: string, pTable: any) => (pTable.version || 1) + 1);
const mockCheckOutdatedLeads = vi.fn(async () => {});

let mockPendingDocs: any[] = [];
let mockProductDocData: any = { priceTable: { version: 2 } };

vi.mock("./db/catalogCache.js", () => ({
  invalidateCatalogCache: () => mockInvalidateCatalogCache(),
}));

vi.mock("./db/pricingHistory.js", () => ({
  saveProductPriceHistory: (...args: any[]) => mockSaveProductPriceHistory(...args),
  savePricingRulesHistory: vi.fn(async () => null),
}));

vi.mock("./db/quoteOutdated.js", () => ({
  checkOutdatedLeads: () => mockCheckOutdatedLeads(),
}));

const mockAuditAdd = vi.fn(async () => ({ id: "audit-1" }));
const mockDocSet = vi.fn(async () => {});
const mockDocDelete = vi.fn(async () => {});

const productRef = {
  id: "prod-1",
  get: vi.fn(async () => ({
    exists: true,
    data: () => mockProductDocData,
  })),
  update: vi.fn(async () => {}),
  set: vi.fn(async () => {}),
};

const pendingDocRef = {
  id: "latest",
  parent: {
    parent: productRef,
  },
  delete: mockDocDelete,
};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((col: string) => {
      if (col === "systemConfigs") {
        return {
          doc: vi.fn(() => ({
            get: vi.fn(async () => ({ exists: false })),
            delete: vi.fn(async () => {}),
          })),
        };
      }
      if (col === "auditLogs") {
        return { add: mockAuditAdd };
      }
      if (col === "products") {
        return {
          doc: vi.fn(() => ({
            collection: vi.fn(() => ({
              doc: vi.fn(() => ({
                set: mockDocSet,
              })),
            })),
          })),
        };
      }
      return {
        doc: vi.fn(() => ({
          get: vi.fn(async () => ({ exists: false })),
          set: mockDocSet,
          delete: mockDocDelete,
        })),
        add: mockAuditAdd,
      };
    }),
    collectionGroup: vi.fn((name: string) => {
      if (name === "pendingPricing") {
        return {
          get: vi.fn(async () => ({
            empty: mockPendingDocs.length === 0,
            docs: mockPendingDocs,
          })),
        };
      }
      return { get: vi.fn(async () => ({ empty: true, docs: [] })) };
    }),
    batch: vi.fn(() => ({
      update: mockBatchUpdate,
      set: mockBatchSet,
      delete: mockBatchDelete,
      commit: mockBatchCommit,
    })),
  },
}));

import { applyScheduledPricing } from "./db/pricingSchedule.js";
import { maybeSchedulePriceTable } from "./db/pricingScheduleSplit.js";
import * as pricingScheduleModule from "./db/pricingSchedule.js";

describe("FX-S1: pricingSchedule and maybeSchedulePriceTable", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPendingDocs = [];
    mockProductDocData = { priceTable: { version: 2 } };
  });

  describe("maybeSchedulePriceTable", () => {
    it("effectiveFrom 내일 → scheduled true, scheduleProductPricing 1회 호출", async () => {
      const scheduleSpy = vi.spyOn(pricingScheduleModule, "scheduleProductPricing");
      const priceTable = {
        terms: [36, 60],
        careTypes: ["visit", "self"],
        cells: { "general:36:visit": { monthlyFee: 30000 } },
        version: 1,
        effectiveFrom: "2026-10-15",
      };
      const res = await maybeSchedulePriceTable("p1", priceTable, "admin@coway.test", "2026-10-14");
      expect(res).toEqual({ scheduled: true, effectiveFrom: "2026-10-15" });
      expect(scheduleSpy).toHaveBeenCalledTimes(1);
      expect(scheduleSpy).toHaveBeenCalledWith("p1", priceTable, "2026-10-15", "admin@coway.test");
    });

    it("effectiveFrom 오늘 → scheduled false, scheduleProductPricing 호출 0회", async () => {
      const scheduleSpy = vi.spyOn(pricingScheduleModule, "scheduleProductPricing");
      const priceTable = {
        terms: [36, 60],
        careTypes: ["visit", "self"],
        cells: { "general:36:visit": { monthlyFee: 30000 } },
        version: 1,
        effectiveFrom: "2026-10-14",
      };
      const res = await maybeSchedulePriceTable("p1", priceTable, "admin@coway.test", "2026-10-14");
      expect(res).toEqual({ scheduled: false });
      expect(scheduleSpy).toHaveBeenCalledTimes(0);
    });

    it("effectiveFrom 없음 → scheduled false, scheduleProductPricing 호출 0회", async () => {
      const scheduleSpy = vi.spyOn(pricingScheduleModule, "scheduleProductPricing");
      const priceTable = {
        terms: [36, 60],
        careTypes: ["visit", "self"],
        cells: { "general:36:visit": { monthlyFee: 30000 } },
        version: 1,
      };
      const res = await maybeSchedulePriceTable("p1", priceTable, "admin@coway.test", "2026-10-14");
      expect(res).toEqual({ scheduled: false });
      expect(scheduleSpy).toHaveBeenCalledTimes(0);
    });
  });

  describe("applyScheduledPricing", () => {
    it("예약일 2026-10-15, 현재 2026-10-14T15:30:00Z(KST 10-15 00:30) → 적용", async () => {
      const scheduledPriceTable = {
        terms: [36, 60],
        careTypes: ["visit", "self"],
        cells: { "general:36:visit": { monthlyFee: 39000 } },
        autoDebitIncluded: true,
        version: 1,
        effectiveFrom: "2026-10-15",
      };

      mockPendingDocs = [
        {
          id: "latest",
          ref: pendingDocRef,
          data: () => ({
            productId: "prod-1",
            priceTable: scheduledPriceTable,
            effectiveFrom: "2026-10-15",
            scheduledBy: "admin@coway.test",
          }),
        },
      ];

      // 현재 시각: 2026-10-14T15:30:00Z (KST 기준 2026-10-15 00:30)
      const res = await applyScheduledPricing(new Date("2026-10-14T15:30:00Z"));

      expect(res.appliedTables).toBe(1);
      // update 1회
      expect(mockBatchUpdate).toHaveBeenCalledTimes(1);
      // priceTable 통째 교체, version은 현재 문서 버전(2) 기준 새 번호(3)
      expect(mockBatchUpdate).toHaveBeenCalledWith(productRef, {
        priceTable: {
          ...scheduledPriceTable,
          version: 3,
        },
        version: FieldValue.increment(1),
      });
      // set merge 0회
      expect(mockBatchSet).toHaveBeenCalledTimes(0);
      // delete pending doc 1회
      expect(mockBatchDelete).toHaveBeenCalledWith(pendingDocRef);
      expect(mockBatchCommit).toHaveBeenCalledTimes(1);
      // invalidateCatalogCache 1회
      expect(mockInvalidateCatalogCache).toHaveBeenCalledTimes(1);
    });

    it("예약일 2026-10-15, 현재 2026-10-14T14:30:00Z(KST 10-14 23:30) → 미적용·캐시 비우기 0회", async () => {
      const scheduledPriceTable = {
        terms: [36, 60],
        careTypes: ["visit", "self"],
        cells: { "general:36:visit": { monthlyFee: 39000 } },
        autoDebitIncluded: true,
        version: 1,
        effectiveFrom: "2026-10-15",
      };

      mockPendingDocs = [
        {
          id: "latest",
          ref: pendingDocRef,
          data: () => ({
            productId: "prod-1",
            priceTable: scheduledPriceTable,
            effectiveFrom: "2026-10-15",
            scheduledBy: "admin@coway.test",
          }),
        },
      ];

      // 현재 시각: 2026-10-14T14:30:00Z (KST 기준 2026-10-14 23:30)
      const res = await applyScheduledPricing(new Date("2026-10-14T14:30:00Z"));

      expect(res.appliedTables).toBe(0);
      expect(mockBatchUpdate).toHaveBeenCalledTimes(0);
      expect(mockBatchSet).toHaveBeenCalledTimes(0);
      expect(mockBatchDelete).toHaveBeenCalledTimes(0);
      expect(mockInvalidateCatalogCache).toHaveBeenCalledTimes(0);
    });
  });
});
