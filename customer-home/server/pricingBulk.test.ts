import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("./db/catalogCache.js", () => ({
  invalidateCatalogCache: vi.fn().mockResolvedValue(undefined),
}));

// Mock firestore
const mockDocSet = vi.fn().mockResolvedValue(undefined);
const mockDocDelete = vi.fn().mockResolvedValue(undefined);
const mockAuditAdd = vi.fn().mockResolvedValue({ id: "audit-1" });

const mockProductsData = [
  {
    id: "p1",
    name: "아이콘 정수기",
    priceTable: {
      version: 1,
      cells: {
        "general:36:visit": { monthlyFee: 33900, autoDebitIncluded: true },
        "general:60:self": { monthlyFee: 29900, autoDebitIncluded: true },
      },
    },
  },
  {
    id: "p2",
    name: "노블 공기청정기",
    priceTable: {
      version: 2,
      cells: {
        "general:60:visit": { monthlyFee: 41900, autoDebitIncluded: false },
      },
    },
  },
];

let mockPendingRules: any = null;
let mockPendingPricing: any = null;
let mockConsultations: any[] = [];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((col: string) => {
      if (col === "products") {
        return {
          get: vi.fn().mockResolvedValue({
            docs: mockProductsData.map((p) => ({
              id: p.id,
              data: () => p,
              ref: {
                set: mockDocSet,
                collection: vi.fn(() => ({
                  doc: vi.fn(() => ({
                    get: vi.fn().mockResolvedValue({
                      exists: Boolean(mockPendingPricing),
                      data: () => mockPendingPricing,
                    }),
                    delete: mockDocDelete,
                  })),
                })),
              },
            })),
          }),
          doc: vi.fn((id: string) => ({
            get: vi.fn().mockResolvedValue({
              exists: mockProductsData.some((p) => p.id === id),
              data: () => mockProductsData.find((p) => p.id === id),
            }),
            set: mockDocSet,
            collection: vi.fn(() => ({
              doc: vi.fn(() => ({
                set: mockDocSet,
                get: vi.fn().mockResolvedValue({ exists: false }),
              })),
            })),
          })),
        };
      }
      if (col === "systemConfigs") {
        return {
          doc: vi.fn((id: string) => ({
            get: vi.fn().mockResolvedValue({
              exists: id === "pending_pricing_rules" ? Boolean(mockPendingRules) : true,
              data: () => (id === "pending_pricing_rules" ? mockPendingRules : { version: 2 }),
            }),
            set: mockDocSet,
            delete: mockDocDelete,
          })),
        };
      }
      if (col === "consultationRequests") {
        return {
          where: vi.fn().mockReturnThis(),
          get: vi.fn().mockResolvedValue({
            docs: mockConsultations.map((c) => ({
              id: c.id,
              data: () => c,
              ref: { set: mockDocSet },
            })),
          }),
        };
      }
      if (col === "auditLogs") {
        return { add: mockAuditAdd };
      }
      return {
        doc: vi.fn(() => ({ set: mockDocSet, get: vi.fn().mockResolvedValue({ exists: false }) })),
        add: mockAuditAdd,
      };
    }),
  },
}));

import { exportPriceTablesCsv, importPriceTablesCsv } from "./db/pricingBulk.js";
import { applyScheduledPricing } from "./db/pricingSchedule.js";
import { checkOutdatedLeads } from "./db/quoteOutdated.js";

describe("M18: 가격 운영 고도화 검증 (pricingBulk.test.ts)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPendingRules = null;
    mockPendingPricing = null;
    mockConsultations = [];
  });

  it("1. CSV 왕복: export 후 즉시 import 검증 시 변경 및 신규 셀이 0건이다", async () => {
    const csv = await exportPriceTablesCsv();
    expect(csv).toContain("productId,productName,channel,term,careType,monthlyFee");

    const dryRes = await importPriceTablesCsv(csv, true, "tester");
    expect(dryRes.success).toBe(true);
    expect(dryRes.invalidRows).toHaveLength(0);
    expect(dryRes.newCellsCount).toBe(0);
    expect(dryRes.changedCellsCount).toBe(0);
  });

  it("2. 오류 행 거부: 존재하지 않는 제품, 잘못된 채널, 음수 요금은 거부된다", async () => {
    const badCsv = [
      "productId,productName,channel,term,careType,monthlyFee,autoDebitIncluded,version",
      "p_invalid,알수없는제품,general,60,visit,30000,true,1",
      "p1,아이콘,unknown_channel,60,visit,30000,true,1",
      "p1,아이콘,general,60,visit,-5000,true,1",
    ].join("\n");

    const res = await importPriceTablesCsv(badCsv, true, "tester");
    expect(res.success).toBe(false);
    expect(res.invalidRows.length).toBe(3);
    expect(res.invalidRows[0].reason).toContain("존재하지 않는 제품");
    expect(res.invalidRows[1].reason).toContain("유효하지 않은 채널");
    expect(res.invalidRows[2].reason).toContain("렌탈료는 0~99,999,999 원화 정수여야 합니다");
  });

  it("2-b. 요금 검증 변형: 정수·지수·소수·상한·0원", async () => {
    const variantCsv = [
      "productId,productName,channel,term,careType,monthlyFee,autoDebitIncluded,version",
      "p1,아이콘,general,60,visit,abc,true,1",
      "p1,아이콘,general,60,visit,1e5,true,1",
      "p1,아이콘,general,60,visit,12.5,true,1",
      "p1,아이콘,general,60,visit,100000000,true,1",
      "p1,아이콘,general,60,visit,0,true,1",
    ].join("\n");

    const res = await importPriceTablesCsv(variantCsv, true, "tester");
    expect(res.invalidRows.length).toBe(4);
    expect(res.invalidRows[0].reason).toContain("렌탈료는 0~99,999,999 원화 정수여야 합니다");
    expect(res.invalidRows[1].reason).toContain("렌탈료는 0~99,999,999 원화 정수여야 합니다");
    expect(res.invalidRows[2].reason).toContain("렌탈료는 0~99,999,999 원화 정수여야 합니다");
    expect(res.invalidRows[3].reason).toContain("렌탈료는 0~99,999,999 범위 내 정수여야 합니다");
    expect(res.validCount).toBe(1);

    const zeroLive = await importPriceTablesCsv(
      [
        "productId,productName,channel,term,careType,monthlyFee,autoDebitIncluded,version",
        "p1,아이콘,general,60,visit,0,true,1",
      ].join("\n"),
      false,
      "tester"
    );
    expect(zeroLive.success).toBe(true);
    expect(zeroLive.validCount).toBe(1);
    const lastCall = mockDocSet.mock.calls.at(-1)?.[0];
    expect(lastCall?.priceTable?.cells?.["general:60:visit"]?.monthlyFee === 0).toBe(true);
  });

  it("3. dryRun이 true인 경우 DB 쓰기(set)를 전혀 수행하지 않는다", async () => {
    const newFeeCsv = [
      "productId,productName,channel,term,careType,monthlyFee,autoDebitIncluded,version",
      "p1,아이콘,general,60,self,25000,true,1",
    ].join("\n");

    const dryRes = await importPriceTablesCsv(newFeeCsv, true, "tester");
    expect(dryRes.dryRun).toBe(true);
    expect(dryRes.changedCellsCount).toBe(1);
    expect(mockDocSet).not.toHaveBeenCalled();

    const liveRes = await importPriceTablesCsv(newFeeCsv, false, "tester");
    expect(liveRes.dryRun).toBe(false);
    expect(mockDocSet).toHaveBeenCalled();
  });

  it("4. 예약 버전 승격 경계: 자정 이전이면 대기, 자정 이후면 승격된다", async () => {
    const targetDate = "2026-10-01T00:00:00.000Z";
    mockPendingRules = {
      rules: { version: 3, autoDebitDiscount: 2000 },
      effectiveFrom: targetDate,
      scheduledBy: "president-1",
    };

    // 하루 전 (2026-09-30) 실행 시 승격 안 됨
    const beforeRes = await applyScheduledPricing(new Date("2026-09-30T23:59:59.000Z"));
    expect(beforeRes.appliedRules).toBe(false);
    expect(mockDocDelete).not.toHaveBeenCalled();

    // 당일 자정 (2026-10-01 00:00:00) 실행 시 승격됨
    const afterRes = await applyScheduledPricing(new Date("2026-10-01T00:00:00.000Z"));
    expect(afterRes.appliedRules).toBe(true);
    expect(mockDocDelete).toHaveBeenCalled();
  });

  it("5. 가격 변경 시 미처리 리드의 스냅샷 버전이 낮으면 quoteOutdated: true가 지정된다", async () => {
    mockConsultations = [
      { id: "lead-active-1", status: "consulting", quoteSnapshot: { rulesVersion: 1, items: [{ productId: "p1" }] }, quoteOutdated: false },
      { id: "lead-completed-2", status: "contracted", quoteSnapshot: { rulesVersion: 1 } },
    ];

    const res = await checkOutdatedLeads();
    expect(res.outdatedCount).toBe(1);
    expect(res.updatedIds).toContain("lead-active-1");
  });
});
