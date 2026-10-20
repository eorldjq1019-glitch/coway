import { describe, it, expect, beforeEach, vi } from "vitest";
import { getMonthProjection, clearProjectionCache } from "./settlementProjection.js";

const { store, mockFirestore } = vi.hoisted(() => {
  const store: Record<string, Record<string, any>> = {};

  function makeQuery(colName: string, filters: Array<{ field: string; op: string; val: any }> = [], limitVal = 2000) {
    return {
      _isQuery: true,
      where: (field: string, op: string, val: any) => makeQuery(colName, [...filters, { field, op, val }], limitVal),
      limit: (l: number) => makeQuery(colName, filters, l),
      get: async () => {
        const col = store[colName] || {};
        let entries = Object.entries(col);
        for (const f of filters) {
          if (f.op === "==") {
            entries = entries.filter(([_, data]) => data[f.field] === f.val);
          }
        }
        if (limitVal) entries = entries.slice(0, limitVal);
        const docs = entries.map(([id, data]) => ({
          id,
          exists: true,
          data: () => JSON.parse(JSON.stringify(data)),
        }));
        return { docs, empty: docs.length === 0, size: docs.length };
      },
    };
  }

  function makeDoc(colName: string, docId: string) {
    return {
      _path: `${colName}/${docId}`,
      id: docId,
      get: async () => {
        const exists = Boolean(store[colName]?.[docId]);
        return {
          exists,
          id: docId,
          data: () => (exists ? JSON.parse(JSON.stringify(store[colName][docId])) : undefined),
        };
      },
    };
  }

  const mockFirestore = {
    collection: (colName: string) => ({
      doc: (docId: string) => makeDoc(colName, docId),
      where: (field: string, op: string, val: any) => makeQuery(colName, [{ field, op, val }]),
      limit: (l: number) => makeQuery(colName, [], l),
      get: async () => makeQuery(colName).get(),
    }),
  };

  return { store, mockFirestore };
});

vi.mock("../_core/firestore.js", () => ({ firestore: mockFirestore }));

let mockCommissionTable = [
  { track: "contract", minCount: 0, perUnitKrw: 200000, label: "기본 계약" },
  { track: "referral", minCount: 0, perUnitKrw: 100000, label: "기본 소개" },
];

vi.mock("./partnerSettings.js", async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...actual,
    getCommissionTable: vi.fn(async () => mockCommissionTable),
  };
});

describe("settlementProjection", () => {
  beforeEach(() => {
    clearProjectionCache();
    store.settlements = { "2026-10": { status: "closed" } };
    store.consultationRequests = {
      c1: {
        rewardPayableMonth: "2026-10",
        referralCode: "P_DRAFT",
        rewardTrack: "contract",
        rewardStatus: "approved",
        rewardContractNo: "NO1",
        rewardContractDate: "2026-10-01",
        leadStage: "won",
      },
      c2: {
        rewardPayableMonth: "2026-10",
        referralCode: "P_DRAFT",
        rewardTrack: "contract",
        rewardStatus: "approved",
        rewardPricingMode: "product_category",
        rewardPricingSnapshot: { amount: 150000 },
        rewardContractNo: "NO2",
        rewardContractDate: "2026-10-02",
        leadStage: "won",
      },
    };
    store.partnerSettlements = {
      "2026-10_P_CONFIRMED": {
        yearMonth: "2026-10",
        partnerId: "P_CONFIRMED",
        status: "confirmed",
        confirmedAt: "2026-10-15T00:00:00.000Z",
        snapshot: {
          partnerId: "P_CONFIRMED",
          partnerName: "확정파트너",
          grossAmount: 400000,
          withholding: 13200,
          netPayout: 386800,
          contracts: 2,
          referrals: 0,
        },
      },
    };
    store.rewardAdjustments = {
      adj1: {
        consultationId: "c_adj",
        partnerCode: "P_DRAFT",
        applyMonth: "2026-10",
        amount: -50000,
        status: "approved",
      },
    };
    store.referralCodes = {
      P_CONFIRMED: {
        code: "P_CONFIRMED",
        ownerName: "확정파트너",
        cowaySellerCode: "CW_CONF",
        branchId: "gangnam",
      },
      P_DRAFT: {
        code: "P_DRAFT",
        ownerName: "미확정파트너",
        cowaySellerCode: "CW_DRAFT",
        branchId: "gangnam",
      },
      P_IDLE: {
        code: "P_IDLE",
        ownerName: "활동없는파트너",
        cowaySellerCode: "",
        branchId: "jongno",
      },
    };
    mockCommissionTable = [
      { track: "contract", minCount: 0, perUnitKrw: 200000, label: "기본 계약" },
      { track: "referral", minCount: 0, perUnitKrw: 100000, label: "기본 소개" },
    ];
  });

  it("1. 확정 파트너는 snapshot 값을 불변으로 반환", async () => {
    const proj = await getMonthProjection("2026-10", { partnerCode: "P_CONFIRMED" });
    expect(proj).toHaveLength(1);
    const p = proj[0];
    expect(p.source).toBe("snapshot");
    expect(p.status).toBe("confirmed");
    expect(p.gross).toBe(400000);
    expect(p.withholding).toBe(13200);
    expect(p.net).toBe(386800);
    expect(p.contracts).toBe(2);

    // 단가표 변경 후에도 스냅샷 불변
    mockCommissionTable = [
      { track: "contract", minCount: 0, perUnitKrw: 999999, label: "인상된 계약" },
      { track: "referral", minCount: 0, perUnitKrw: 50000, label: "소개" },
    ];
    clearProjectionCache();
    const proj2 = await getMonthProjection("2026-10", { partnerCode: "P_CONFIRMED" });
    expect(proj2[0].gross).toBe(400000);
    expect(proj2[0].net).toBe(386800);
  });

  it("2. 미확정 파트너는 항목 + 제품군 단가 + 공제 계산 반환", async () => {
    const proj = await getMonthProjection("2026-10", { partnerCode: "P_DRAFT" });
    expect(proj).toHaveLength(1);
    const p = proj[0];
    expect(p.source).toBe("computed");
    expect(p.status).toBe("draft");
    // c1(legacy 200,000) + c2(product_category 150,000) - adj(50,000) = 300,000 gross
    expect(p.gross).toBe(300000);
    // withholding 3.3% = 9,900
    expect(p.withholding).toBe(9900);
    expect(p.net).toBe(290100);
    expect(p.contracts).toBe(2);
  });

  it("3. 활동 없는 파트너는 0원/0건 반환", async () => {
    const proj = await getMonthProjection("2026-10", { partnerCode: "P_IDLE" });
    expect(proj).toHaveLength(1);
    const p = proj[0];
    expect(p.source).toBe("computed");
    expect(p.status).toBe("draft");
    expect(p.gross).toBe(0);
    expect(p.withholding).toBe(0);
    expect(p.net).toBe(0);
    expect(p.contracts).toBe(0);
  });

  it("4. 지점 필터 정상 동작", async () => {
    const gangnam = await getMonthProjection("2026-10", { branchIds: ["gangnam"] });
    expect(gangnam.map((p) => p.partnerCode).sort()).toEqual(["P_CONFIRMED", "P_DRAFT"]);
    const jongno = await getMonthProjection("2026-10", { branchIds: ["jongno"] });
    expect(jongno.map((p) => p.partnerCode)).toEqual(["P_IDLE"]);
  });
});
