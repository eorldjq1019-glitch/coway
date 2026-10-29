import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  rewardMonthQuery,
  collectRewardItems,
  closeMonthRewards,
  confirmPartnerRewards,
  confirmMonthRewards,
} from "./db/rewardSettlement.js";
import {
  listMonthRewardRows,
  partnerRewardHistory,
} from "./db/rewardHistory.js";

const { store, state, StrictMockTx, makeDoc, makeQuery, mockFirestore } = vi.hoisted(() => {
  const store: Record<string, Record<string, any>> = {};
  const state = { writeCount: 0 };

  class StrictMockTx {
    private written = false;

    async get(target: any) {
      if (this.written) {
        throw new Error("StrictTxViolation: Read after write is forbidden in transaction");
      }
      return target.get();
    }

    set(docRef: any, data: any, options?: { merge?: boolean }) {
      this.written = true;
      state.writeCount++;
      const [col, id] = docRef._path.split("/");
      store[col] = store[col] || {};
      if (options?.merge && store[col][id]) {
        store[col][id] = { ...store[col][id], ...JSON.parse(JSON.stringify(data)) };
      } else {
        store[col][id] = JSON.parse(JSON.stringify(data));
      }
    }

    update(docRef: any, data: any) {
      this.written = true;
      state.writeCount++;
      const [col, id] = docRef._path.split("/");
      store[col] = store[col] || {};
      store[col][id] = { ...(store[col][id] || {}), ...JSON.parse(JSON.stringify(data)) };
    }
  }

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
      set: async (data: any, options?: { merge?: boolean }) => {
        state.writeCount++;
        store[colName] = store[colName] || {};
        if (options?.merge && store[colName][docId]) {
          store[colName][docId] = { ...store[colName][docId], ...JSON.parse(JSON.stringify(data)) };
        } else {
          store[colName][docId] = JSON.parse(JSON.stringify(data));
        }
      },
      update: async (data: any) => {
        state.writeCount++;
        store[colName] = store[colName] || {};
        store[colName][docId] = { ...(store[colName][docId] || {}), ...JSON.parse(JSON.stringify(data)) };
      },
    };
  }

  const mockFirestore = {
    collection: (colName: string) => ({
      doc: (docId: string) => makeDoc(colName, docId),
      where: (field: string, op: string, val: any) => makeQuery(colName, [{ field, op, val }]),
      get: async () => makeQuery(colName).get(),
    }),
    runTransaction: async (cb: (tx: StrictMockTx) => Promise<any>) => {
      const tx = new StrictMockTx();
      return cb(tx);
    },
  };

  return { store, state, StrictMockTx, makeDoc, makeQuery, mockFirestore };
});

vi.mock("./_core/firestore.js", () => ({ firestore: mockFirestore }));
vi.mock("../_core/firestore.js", () => ({ firestore: mockFirestore }));

vi.mock("./db/partnerBankAccounts.js", () => ({
  getDecryptedBankAccountForExport: vi.fn(async (partnerId: string) => {
    return store.partnerBankAccounts?.[partnerId] ?? null;
  }),
  readBankAccountForSettlement: vi.fn(async (partnerId: string) => {
    const acc = store.partnerBankAccounts?.[partnerId];
    if (!acc) return { state: "none" };
    return {
      state: "ok",
      bankName: acc.bankName,
      accountNumber: acc.accountNumber,
      accountHolder: acc.accountHolder || "",
    };
  }),
}));

const sampleTable = [
  { track: "contract", minCount: 0, perUnitKrw: 200000, label: "10건 이하" },
  { track: "contract", minCount: 11, perUnitKrw: 220000, label: "11~15건" },
  { track: "referral", minCount: 0, perUnitKrw: 50000, label: "10건 이하" },
];

describe("rewardSettlement", () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
    state.writeCount = 0;
    store.siteSettings = {
      commission_tiers: {
        settingKey: "commission_tiers",
        settingValue: JSON.stringify(sampleTable),
      },
    };
    store.referralCodes = {
      P1: { partnerName: "홍길동 파트너", partnerId: "P1" },
      P2: { partnerName: "이몽룡 파트너", partnerId: "P2" },
    };
  });

  it("(a) 마감: approved 3건(두 회원) → 달 closed·합계·partnerCodes", async () => {
    store.settlements = { "2026-10": { yearMonth: "2026-10", status: "open" } };
    store.consultationRequests = {
      c1: { rewardPayableMonth: "2026-10", referralCode: "P1", rewardTrack: "contract", rewardStatus: "approved", rewardContractNo: "NO1001", rewardContractDate: "2026-10-01", leadStage: "won" },
      c2: { rewardPayableMonth: "2026-10", referralCode: "P1", rewardTrack: "referral", rewardStatus: "approved", rewardContractNo: "NO1002", rewardContractDate: "2026-10-02", leadStage: "won" },
      c3: { rewardPayableMonth: "2026-10", referralCode: "P2", rewardTrack: "contract", rewardStatus: "approved", rewardContractNo: "NO1003", rewardContractDate: "2026-10-03", leadStage: "won" },
    };

    const res = await closeMonthRewards("2026-10", "admin-1");
    expect(res.status).toBe("closed");
    expect(res.totalPartners).toBe(2);
    expect(res.totalContracts).toBe(2);
    expect(res.totalReferrals).toBe(1);
    expect(res.partnerCodes).toEqual(["P1", "P2"]);
    expect(res.grossAmount).toBe(450000); // P1 (250000) + P2 (200000)
    expect(store.settlements["2026-10"].status).toBe("closed");
    expect(store.settlements["2026-10"].confirmedPartners).toBe(0);
  });

  it("(b) 이미 closed 인 달 마감 → PRECONDITION_FAILED·쓰기 0회", async () => {
    store.settlements = { "2026-10": { yearMonth: "2026-10", status: "closed" } };
    const initialWrites = state.writeCount;
    await expect(closeMonthRewards("2026-10", "admin-1")).rejects.toThrow("작성중인 달만 마감할 수 있습니다");
    expect(state.writeCount).toBe(initialWrites);
  });

  it("(c) 같은 멱등키 재호출 → 쓰기 0회", async () => {
    store.settlements = {
      "2026-10": { yearMonth: "2026-10", status: "closed", idempotencyKey: "idem-close-1", grossAmount: 450000 },
    };
    const initialWrites = state.writeCount;
    const res = await closeMonthRewards("2026-10", "admin-1", "idem-close-1");
    expect(res.idempotencyKey).toBe("idem-close-1");
    expect(state.writeCount).toBe(initialWrites);
  });

  it("(d) 회원 확정: 달 open 이면 PRECONDITION_FAILED·쓰기 0회", async () => {
    store.settlements = { "2026-10": { yearMonth: "2026-10", status: "open" } };
    const initialWrites = state.writeCount;
    await expect(confirmPartnerRewards("2026-10", "P1", "admin-1")).rejects.toThrow("마감된 달만 회원별 확정할 수 있습니다");
    expect(state.writeCount).toBe(initialWrites);
  });

  it("(e) 회원 확정 성공 → snapshot.items 길이·트랙별 단가·상담 3건 중 그 회원 2건만 confirmed·달 confirmedPartners 1", async () => {
    store.settlements = { "2026-10": { yearMonth: "2026-10", status: "closed", totalPartners: 2, confirmedPartners: 0 } };
    store.consultationRequests = {
      c1: { rewardPayableMonth: "2026-10", referralCode: "P1", rewardTrack: "contract", rewardStatus: "approved", rewardContractNo: "NO1001", rewardContractDate: "2026-10-01", leadStage: "won" },
      c2: { rewardPayableMonth: "2026-10", referralCode: "P1", rewardTrack: "referral", rewardStatus: "approved", rewardContractNo: "NO1002", rewardContractDate: "2026-10-02", leadStage: "won" },
      c3: { rewardPayableMonth: "2026-10", referralCode: "P2", rewardTrack: "contract", rewardStatus: "approved", rewardContractNo: "NO1003", rewardContractDate: "2026-10-03", leadStage: "won" },
    };
    store.partnerBankAccounts = {
      P1: { bankName: "신한은행", accountNumber: "110-123-456789" },
    };

    const res = await confirmPartnerRewards("2026-10", "P1", "admin-1", "idem-p1");
    expect(res.isIdempotent).toBe(false);
    expect(res.snapshot.items).toHaveLength(2);
    expect(res.snapshot.items[0].unitPrice).toBe(200000); // contract
    expect(res.snapshot.items[1].unitPrice).toBe(50000);  // referral
    expect(res.snapshot.contracts).toBe(1);
    expect(res.snapshot.referrals).toBe(1);

    // c1, c2는 confirmed, c3는 여전히 approved
    expect(store.consultationRequests.c1.rewardStatus).toBe("confirmed");
    expect(store.consultationRequests.c1.rewardSettlementId).toBe("2026-10_P1");
    expect(store.consultationRequests.c2.rewardStatus).toBe("confirmed");
    expect(store.consultationRequests.c3.rewardStatus).toBe("approved");

    // 달 confirmedPartners 증가
    expect(store.settlements["2026-10"].confirmedPartners).toBe(1);
  });

  it("(f) 같은 회원 다른 멱등키 재확정 → CONFLICT 및 같은 멱등키 멱등 반환", async () => {
    store.settlements = { "2026-10": { yearMonth: "2026-10", status: "closed", totalPartners: 2, confirmedPartners: 1 } };
    store.partnerSettlements = {
      "2026-10_P1": {
        partnerId: "P1",
        yearMonth: "2026-10",
        status: "confirmed",
        idempotencyKey: "idem-p1",
        snapshot: { partnerId: "P1", contracts: 1, referrals: 1, grossAmount: 250000 },
      },
    };

    // 다른 멱등키 재확정 -> CONFLICT
    await expect(confirmPartnerRewards("2026-10", "P1", "admin-1", "other-idem")).rejects.toThrow("이미 확정된 회원입니다");

    // 같은 멱등키 -> 멱등 반환
    const idemRes = await confirmPartnerRewards("2026-10", "P1", "admin-1", "idem-p1");
    expect(idemRes.isIdempotent).toBe(true);
    expect(idemRes.snapshot.contracts).toBe(1);
  });

  it("(g) 달 확정: 회원 1/2 확정 상태 → PRECONDITION_FAILED, 2/2 → confirmed", async () => {
    store.settlements = {
      "2026-10": { yearMonth: "2026-10", status: "closed", totalPartners: 2, confirmedPartners: 1 },
    };

    // 1/2 확정 -> 실패
    await expect(confirmMonthRewards("2026-10", "admin-1")).rejects.toThrow("아직 확정하지 않은 회원이 있습니다");

    // 2/2 확정 -> 성공
    store.settlements["2026-10"].confirmedPartners = 2;
    const confirmRes = await confirmMonthRewards("2026-10", "admin-1", "idem-month");
    expect(confirmRes.status).toBe("confirmed");
    expect(store.settlements["2026-10"].status).toBe("confirmed");

    // 같은 멱등키 재호출
    const idemRes = await confirmMonthRewards("2026-10", "admin-1", "idem-month");
    expect(idemRes.status).toBe("confirmed");
  });

  it("(h) listMonthRewardRows: 확정 회원은 snapshot 금액(단가표를 바꿔도 그대로), 미확정 회원은 계산값, lostStageCount", async () => {
    store.settlements = { "2026-10": { yearMonth: "2026-10", status: "closed" } };
    store.partnerSettlements = {
      "2026-10_P1": {
        partnerId: "P1",
        yearMonth: "2026-10",
        status: "confirmed",
        snapshot: { contracts: 1, referrals: 0, grossAmount: 200000, netPayout: 193400, withholding: 6600 },
      },
    };
    store.consultationRequests = {
      c1: { rewardPayableMonth: "2026-10", referralCode: "P1", rewardTrack: "contract", rewardStatus: "confirmed", rewardContractNo: "NO1", rewardContractDate: "2026-10-01", leadStage: "lost" },
      c2: { rewardPayableMonth: "2026-10", referralCode: "P2", rewardTrack: "contract", rewardStatus: "approved", rewardContractNo: "NO2", rewardContractDate: "2026-10-02", leadStage: "won" },
    };

    // 단가표 변경
    const updatedTable = [
      { track: "contract", minCount: 0, perUnitKrw: 999999, label: "변경된 단가" },
      { track: "referral", minCount: 0, perUnitKrw: 888888, label: "변경된 단가" },
    ];
    store.siteSettings.commission_tiers.settingValue = JSON.stringify(updatedTable);

    const listRes = await listMonthRewardRows("2026-10");
    expect(listRes.status).toBe("closed");
    expect(listRes.rows).toHaveLength(2);

    const p1Row = listRes.rows.find((r) => r.partnerCode === "P1");
    expect(p1Row?.status).toBe("confirmed");
    expect(p1Row?.grossAmount).toBe(200000); // 스냅샷 금액 유지 (999999로 바뀌지 않음)
    expect(p1Row?.lostStageCount).toBe(1);   // c1이 lost 단계

    const p2Row = listRes.rows.find((r) => r.partnerCode === "P2");
    expect(p2Row?.status).toBe("approved");
    expect(p2Row?.grossAmount).toBe(999999); // 변경된 단가표로 계산
    expect(p2Row?.lostStageCount).toBe(0);

    // partnerRewardHistory 테스트
    const hist = await partnerRewardHistory("P1", ["2026-10"]);
    expect(hist[0].status).toBe("confirmed");
    expect(hist[0].grossAmount).toBe(200000);

    // 12개 초과 시 BAD_REQUEST
    await expect(partnerRewardHistory("P1", new Array(13).fill("2026-10"))).rejects.toThrow("months는 1~12개 사이여야 합니다");
  });

  it("(i) 엄격 목 자체: 쓰기 뒤 tx.get → throw", async () => {
    await mockFirestore.runTransaction(async (tx) => {
      tx.set(makeDoc("test", "t1"), { hello: "world" });
      await expect(tx.get(makeDoc("test", "t1"))).rejects.toThrow("StrictTxViolation: Read after write is forbidden in transaction");
    });
  });

  it("(j) 차감 반영: 차감 -200000 있는 회원 확정 → gross 감소 및 조정 applied, 차감이 더 커서 음수면 PRECONDITION_FAILED 및 쓰기 0회, snapshot.usageCount", async () => {
    store.settlements = {
      "2026-11": { status: "closed", totalPartners: 1, confirmedPartners: 0 },
    };
    store.consultationRequests = {
      c_adj_1: {
        rewardPayableMonth: "2026-11",
        referralCode: "P_ADJ",
        rewardTrack: "contract",
        rewardStatus: "approved",
        rewardContractNo: "NO_ADJ_1",
        rewardContractDate: "2026-11-01",
        leadStage: "won",
      },
    };
    store.rewardAdjustments = {
      adj_1: {
        consultationId: "adj_1",
        partnerCode: "P_ADJ",
        amount: -50000,
        applyMonth: "2026-11",
        status: "approved",
        sourceSettlementId: "2026-10_P_ADJ",
      },
    };

    const res = await confirmPartnerRewards("2026-11", "P_ADJ", "admin_1");
    expect(res.snapshot.grossAmount).toBe(150000);
    expect(res.snapshot.usageCount).toBe(1);
    expect(res.snapshot.adjustments).toEqual([
      { consultationId: "adj_1", amount: -50000, sourceSettlementId: "2026-10_P_ADJ" },
    ]);
    expect(store.rewardAdjustments.adj_1.status).toBe("applied");
    expect(store.rewardAdjustments.adj_1.appliedSettlementId).toBe("2026-11_P_ADJ");

    store.settlements["2026-12"] = { status: "closed", totalPartners: 1, confirmedPartners: 0 };
    store.consultationRequests["c_adj_2"] = {
      rewardPayableMonth: "2026-12",
      referralCode: "P_NEG",
      rewardTrack: "contract",
      rewardStatus: "approved",
      rewardContractNo: "NO_ADJ_2",
      rewardContractDate: "2026-12-01",
      leadStage: "won",
    };
    store.rewardAdjustments["adj_neg"] = {
      consultationId: "adj_neg",
      partnerCode: "P_NEG",
      amount: -300000,
      applyMonth: "2026-12",
      status: "approved",
      sourceSettlementId: "2026-11_P_NEG",
    };

    const writeCountBefore = state.writeCount;
    await expect(confirmPartnerRewards("2026-12", "P_NEG", "admin_1")).rejects.toThrow(
      "차감액이 지급액보다 큽니다 — 차감 후보를 면제하거나 다음 달로 미루세요"
    );
    expect(state.writeCount).toBe(writeCountBefore);
  });

  it("(k) 2001건 대상 시 월 마감 거부(PRECONDITION_FAILED) 및 쓰기 0회", async () => {
    store.settlements = { "2026-10": { yearMonth: "2026-10", status: "open" } };
    store.consultationRequests = {};
    for (let i = 1; i <= 2001; i++) {
      store.consultationRequests[`c_${i}`] = {
        rewardPayableMonth: "2026-10",
        referralCode: "P1",
        rewardTrack: "contract",
        rewardStatus: "approved",
        rewardContractNo: `NO_${i}`,
      };
    }
    const initialWrites = state.writeCount;
    await expect(closeMonthRewards("2026-10", "admin-1")).rejects.toThrow(
      "이번 달 대상이 2,000건을 넘어 자동 마감할 수 없습니다 — 개발자 확인 필요"
    );
    expect(state.writeCount).toBe(initialWrites);
    expect(store.settlements["2026-10"].status).toBe("open");
  });

  it("(l) 회원 확정 시 partnerSettlements 및 snapshot에 지점(branchId) 기록", async () => {
    store.settlements = { "2026-10": { yearMonth: "2026-10", status: "closed", totalPartners: 1, confirmedPartners: 0 } };
    store.referralCodes = {
      P_BRANCH: { partnerName: "강남 파트너", partnerId: "P_BRANCH", branchId: "branch-gangnam" },
    };
    store.consultationRequests = {
      c_b1: {
        rewardPayableMonth: "2026-10",
        referralCode: "P_BRANCH",
        rewardTrack: "contract",
        rewardStatus: "approved",
        rewardContractNo: "NO_B1",
      },
    };
    const res = await confirmPartnerRewards("2026-10", "P_BRANCH", "admin-1");
    expect(res.snapshot.branchId).toBe("branch-gangnam");
    expect(store.partnerSettlements["2026-10_P_BRANCH"].branchId).toBe("branch-gangnam");
  });
});
