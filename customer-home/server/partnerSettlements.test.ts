import { describe, it, expect, vi, beforeEach } from "vitest";
import { closeMonth, confirmSettlement, listPartnerSettlementsForMonth } from "./db/partnerSettlements.js";

const settlementsStore: Record<string, any> = {};
const partnerSettlementsStore: Record<string, any> = {};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => {
      if (colName === "settlements") {
        return {
          doc: vi.fn((docId: string) => ({
            get: vi.fn().mockImplementation(async () => ({
              exists: Boolean(settlementsStore[docId]),
              data: () => settlementsStore[docId],
            })),
            set: vi.fn().mockImplementation(async (data: any) => {
              settlementsStore[docId] = { ...(settlementsStore[docId] || {}), ...data };
            }),
          })),
        };
      }
      if (colName === "partnerSettlements") {
        return {
          doc: vi.fn((docId: string) => ({
            get: vi.fn().mockImplementation(async () => ({
              exists: Boolean(partnerSettlementsStore[docId]),
              data: () => partnerSettlementsStore[docId],
            })),
            set: vi.fn().mockImplementation(async (data: any) => {
              partnerSettlementsStore[docId] = { ...(partnerSettlementsStore[docId] || {}), ...data };
            }),
          })),
          where: vi.fn((field: string, op: string, val: any) => {
            const query: any = {
              limit: vi.fn(() => query),
              get: vi.fn().mockImplementation(async () => {
                const docs = Object.entries(partnerSettlementsStore)
                  .filter(([_, d]) => d && d[field] === val)
                  .map(([id, d]) => ({ id, data: () => d }));
                return { docs };
              }),
            };
            return query;
          }),
        };
      }
      const defaultColl: any = {
        doc: vi.fn(() => ({
          get: vi.fn().mockResolvedValue({ exists: false, data: () => null }),
          set: vi.fn().mockResolvedValue(undefined),
        })),
        limit: vi.fn(() => defaultColl),
        get: vi.fn().mockResolvedValue({ docs: [] }),
      };
      return defaultColl;
    }),
  },
}));

describe("partnerSettlements - Partner-specific confirm and monthly fallback removal", () => {
  const ym = "2026-08";

  beforeEach(() => {
    delete settlementsStore[ym];
    delete partnerSettlementsStore[ym];
    delete partnerSettlementsStore[`${ym}_partner-01`];
  });

  it("partnerId를 포함하여 confirm 시 파트너별 문서가 생성되고 월 단위 폴백 문서는 생성되지 않는다", async () => {
    await closeMonth(ym, "manager-01", { grossAmount: 1000000 });

    await confirmSettlement(ym, "manager-01", undefined, { partnerId: "partner-01" });

    // 파트너별 정산 문서 생성 확인
    expect(partnerSettlementsStore[`${ym}_partner-01`]).toBeDefined();
    expect(partnerSettlementsStore[`${ym}_partner-01`].partnerId).toBe("partner-01");
    expect(partnerSettlementsStore[`${ym}_partner-01`].status).toBe("confirmed");

    // 월 단위 폴백 문서는 제거되어 존재하지 않아야 함
    expect(partnerSettlementsStore[ym]).toBeUndefined();
  });

  it("listPartnerSettlementsForMonth 호출 시 파트너별 필드가 정상 반환된다", async () => {
    partnerSettlementsStore[`${ym}_partner-01`] = {
      partnerId: "partner-01",
      name: "홍길동",
      cowaySellerCode: "CW1234",
      estimated: 500000,
      hqAmount: 483500,
      confirmedAt: new Date("2026-08-31"),
      contracts: 3,
      yearMonth: ym,
    };

    const items = await listPartnerSettlementsForMonth(ym);
    expect(items.length).toBeGreaterThanOrEqual(1);
    const item = items.find((p) => p.partnerId === "partner-01");
    expect(item).toBeDefined();
    expect(item?.name).toBe("홍길동");
    expect(item?.cowaySellerCode).toBe("CW1234");
    expect(item?.estimated).toBe(500000);
    expect(item?.hqAmount).toBe(483500);
    expect(item?.unmapped).toBe(false);
  });
});
