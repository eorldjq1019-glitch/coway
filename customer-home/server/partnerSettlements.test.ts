import { describe, it, expect, vi, beforeEach } from "vitest";
import { closeMonth, confirmSettlement, listPartnerSettlementsForMonth, getPartnerSettlementSnapshots } from "./db/partnerSettlements.js";

const settlementsStore: Record<string, any> = {};
const partnerSettlementsStore: Record<string, any> = {};

let startAfterCallCount = 0;

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
      const tx = {
        get: async (ref: any) => ref.get(),
        set: async (ref: any, data: any, opts?: any) => ref.set(data, opts),
        update: async (ref: any, data: any) => ref.set(data, { merge: true }),
      };
      return cb(tx);
    }),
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
        const createQuery = () => {
          const filters: Array<{ field: string; val: any }> = [];
          let limitNum = 500;
          let afterId: string | null = null;
          let orderField: any = null;
          const query: any = {
            where: vi.fn((f: string, op: string, v: any) => { filters.push({ field: f, val: v }); return query; }),
            limit: vi.fn((num: number) => { limitNum = num; return query; }),
            orderBy: vi.fn((f?: any) => { orderField = f; return query; }),
            startAfter: vi.fn((lastDocOrId: any) => {
              startAfterCallCount++;
              afterId = typeof lastDocOrId === "string" ? lastDocOrId : (lastDocOrId?.id ?? null);
              return query;
            }),
            get: vi.fn().mockImplementation(async () => {
              let entries = Object.entries(partnerSettlementsStore).filter(([_, d]) => {
                return filters.every((f) => d && d[f.field] === f.val);
              });
              const isDocId = !orderField || (typeof orderField === "object" && typeof (orderField as any)?.isEqual === "function") || String(orderField).includes("documentId") || orderField === "__name__";
              if (isDocId) {
                entries.sort((a, b) => a[0].localeCompare(b[0]));
              } else {
                entries = entries.filter(([_, d]) => d && d[orderField] !== undefined).sort((a, b) => {
                  const valA = a[1]?.[orderField];
                  const valB = b[1]?.[orderField];
                  return String(valA).localeCompare(String(valB));
                });
              }
              if (afterId) {
                const idx = entries.findIndex(([id]) => id === afterId);
                if (idx >= 0) entries = entries.slice(idx + 1);
              }
              const paged = entries.slice(0, limitNum);
              const docs = paged.map(([id, d]) => {
                const refObj: any = {
                  id,
                  get: vi.fn().mockImplementation(async () => ({ exists: Boolean(partnerSettlementsStore[id]), data: () => partnerSettlementsStore[id], ref: refObj })),
                  set: vi.fn().mockImplementation(async (data: any) => { partnerSettlementsStore[id] = { ...(partnerSettlementsStore[id] || {}), ...data }; }),
                  update: vi.fn().mockImplementation(async (data: any) => { partnerSettlementsStore[id] = { ...(partnerSettlementsStore[id] || {}), ...data }; }),
                };
                return { id, data: () => d, ref: refObj };
              });
              return { docs, empty: docs.length === 0 };
            }),
          };
          return query;
        };
        return {
          doc: vi.fn((docId: string) => {
            const refObj: any = {
              id: docId,
              get: vi.fn().mockImplementation(async () => ({
                exists: Boolean(partnerSettlementsStore[docId]),
                data: () => partnerSettlementsStore[docId],
                ref: refObj,
              })),
              set: vi.fn().mockImplementation(async (data: any) => {
                partnerSettlementsStore[docId] = { ...(partnerSettlementsStore[docId] || {}), ...data };
              }),
              update: vi.fn().mockImplementation(async (data: any) => {
                partnerSettlementsStore[docId] = { ...(partnerSettlementsStore[docId] || {}), ...data };
              }),
            };
            return refObj;
          }),
          where: vi.fn((field: string, op: string, val: any) => createQuery().where(field, op, val)),
          limit: vi.fn((num: number) => createQuery().limit(num)),
          orderBy: vi.fn(() => createQuery()),
          get: vi.fn(async () => createQuery().get()),
        };
      }
      const defaultColl: any = {
        doc: vi.fn((docId?: string) => ({
          get: vi.fn().mockResolvedValue({
            exists: true,
            data: () => ({
              settingValue: JSON.stringify([
                { track: "contract", minCount: 0, perUnitKrw: 180000, label: "T1" },
                { track: "referral", minCount: 0, perUnitKrw: 50000, label: "R1" },
              ]),
            }),
          }),
          set: vi.fn().mockResolvedValue(undefined),
        })),
        limit: vi.fn(() => defaultColl),
        where: vi.fn(() => defaultColl),
        orderBy: vi.fn(() => defaultColl),
        startAfter: vi.fn(() => defaultColl),
        get: vi.fn().mockResolvedValue({ docs: [], empty: true }),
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

  it("getPartnerSettlementSnapshots 호출 시 501건 파트너 문서 전건 맵 매핑 (2페이지 커서 startAfter 검증)", { timeout: 5000 }, async () => {
    startAfterCallCount = 0;
    for (let i = 1; i <= 501; i++) {
      const padId = `p${String(i).padStart(4, "0")}`;
      partnerSettlementsStore[padId] = {
        partnerId: padId,
        yearMonth: ym,
        status: "confirmed",
        snapshot: { partnerId: padId, contracts: 1, grossAmount: 180000 },
      };
    }
    const map = await getPartnerSettlementSnapshots(ym);
    expect(map.size).toBe(501);
    expect(startAfterCallCount).toBeGreaterThanOrEqual(1);
    for (let i = 1; i <= 501; i++) {
      const padId = `p${String(i).padStart(4, "0")}`;
      expect(map.has(padId)).toBe(true);
    }
  });
});
