import { describe, it, expect, beforeEach, vi } from "vitest";
import { listBoardRows, listMonthRewardRows, partnerRewardHistory } from "./db/rewardHistory.js";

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

vi.mock("./_core/firestore.js", () => ({ firestore: mockFirestore }));
vi.mock("../_core/firestore.js", () => ({ firestore: mockFirestore }));

vi.mock("./db/partnerSettings.js", () => ({
  getCommissionTable: vi.fn(async () => [
    { track: "contract", minCount: 0, perUnitKrw: 200000, label: "기본 계약" },
    { track: "referral", minCount: 0, perUnitKrw: 100000, label: "기본 소개" },
  ]),
}));

describe("rewardHistory — listBoardRows", () => {
  beforeEach(() => {
    store.settlements = {
      "2026-10": { status: "closed" },
    };
    store.consultationRequests = {
      c1: {
        rewardPayableMonth: "2026-10",
        referralCode: "P_CONFIRMED",
        rewardTrack: "contract",
        rewardStatus: "confirmed",
        rewardContractNo: "NO1",
        rewardContractDate: "2026-10-01",
        leadStage: "won",
      },
    };
    store.partnerSettlements = {
      "2026-10_P_CONFIRMED": {
        yearMonth: "2026-10",
        partnerId: "P_CONFIRMED",
        status: "confirmed",
        snapshot: { grossAmount: 300000, netPayout: 290100, contracts: 1, referrals: 0 },
        confirmedAt: "2026-10-05T00:00:00.000Z",
      },
    };
    store.referralCodes = {
      P_CONFIRMED: {
        code: "P_CONFIRMED",
        ownerName: "확정회원",
        cowaySellerCode: "CW999",
        branchId: "gangnam",
      },
      P_NO_REWARD: {
        code: "P_NO_REWARD",
        ownerName: "활동없는회원",
        cowaySellerCode: "",
        branchId: "gangnam",
      },
      P_OTHER_BRANCH: {
        code: "P_OTHER_BRANCH",
        ownerName: "타지점회원",
        cowaySellerCode: "CW888",
        branchId: "jongno",
      },
    };
  });

  it("1. 보상 없는 회원 0 행 포함: 활동 없는 회원도 0건/0원으로 items에 포함된다", async () => {
    const res = await listBoardRows("2026-10");
    expect(res.status).toBe("closed");
    const noReward = res.items.find((i) => i.partnerId === "P_NO_REWARD");
    expect(noReward).toBeDefined();
    expect(noReward?.contracts).toBe(0);
    expect(noReward?.referrals).toBe(0);
    expect(noReward?.estimated).toBe(0);
    expect(noReward?.hqAmount).toBe(0);
    expect(noReward?.rewardStatus).toBe("none");
  });

  it("2. 지점 필터: branchId 전달 시 해당 지점의 회원만 반환된다", async () => {
    const res = await listBoardRows("2026-10", "gangnam");
    const partnerIds = res.items.map((i) => i.partnerId);
    expect(partnerIds).toContain("P_CONFIRMED");
    expect(partnerIds).toContain("P_NO_REWARD");
    expect(partnerIds).not.toContain("P_OTHER_BRANCH");
  });

  it("3. 확정 회원은 snapshot 금액: 단가표 계산과 무관하게 snapshot의 gross/net 금액을 반환한다", async () => {
    const res = await listBoardRows("2026-10");
    const confirmed = res.items.find((i) => i.partnerId === "P_CONFIRMED");
    expect(confirmed).toBeDefined();
    expect(confirmed?.estimated).toBe(300000);
    expect(confirmed?.hqAmount).toBe(290100);
    expect(confirmed?.rewardStatus).toBe("confirmed");
  });

  it("4. cowaySellerCode 없으면 unmapped: 판매인 코드가 없으면 unmapped: true", async () => {
    const res = await listBoardRows("2026-10");
    const noSellerCode = res.items.find((i) => i.partnerId === "P_NO_REWARD");
    const withSellerCode = res.items.find((i) => i.partnerId === "P_CONFIRMED");
    expect(noSellerCode?.unmapped).toBe(true);
    expect(withSellerCode?.unmapped).toBe(false);
  });
});
