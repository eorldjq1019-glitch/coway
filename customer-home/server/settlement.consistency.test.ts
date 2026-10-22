import { describe, it, expect, vi, beforeEach } from "vitest";

const { store, mockFirestore } = vi.hoisted(() => {
  const store: Record<string, Record<string, any>> = {};

  function makeQuery(colName: string, filters: Array<{ field: string; op: string; val: any }> = [], limitVal = 2000) {
    return {
      _isQuery: true,
      where: (field: string, op: string, val: any) => makeQuery(colName, [...filters, { field, op, val }], limitVal),
      limit: (l: number) => makeQuery(colName, filters, l),
      orderBy: () => makeQuery(colName, filters, limitVal),
      get: async () => {
        const col = store[colName] || {};
        let entries = Object.entries(col);
        for (const f of filters) {
          if (f.op === "==") {
            entries = entries.filter(([_, data]) => data[f.field] === f.val);
          } else if (f.op === "in" && Array.isArray(f.val)) {
            entries = entries.filter(([_, data]) => f.val.includes(data[f.field]));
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
      set: async (val: any) => {
        store[colName] = store[colName] || {};
        store[colName][docId] = val;
      },
    };
  }

  const mockFirestore = {
    collection: (colName: string) => ({
      doc: (docId: string) => makeDoc(colName, docId),
      where: (field: string, op: string, val: any) => makeQuery(colName, [{ field, op, val }]),
      limit: (l: number) => makeQuery(colName, [], l),
      orderBy: () => makeQuery(colName),
      get: async () => makeQuery(colName).get(),
    }),
  };

  return { store, mockFirestore };
});

vi.mock("./_core/firestore.js", () => ({ firestore: mockFirestore }));
vi.mock("../_core/firestore.js", () => ({ firestore: mockFirestore }));

let mockCommissionTable = [
  { track: "contract", minCount: 0, perUnitKrw: 200000, label: "기본 계약" },
  { track: "referral", minCount: 0, perUnitKrw: 100000, label: "기본 소개" },
];

vi.mock("./db/partnerSettings.js", async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...actual,
    getCommissionTiers: vi.fn(async () => mockCommissionTable),
    getCommissionTable: vi.fn(async () => mockCommissionTable),
  };
});

import { clearProjectionCache, getMonthProjection } from "./db/settlementProjection.js";
import { getPartnerPortalSummary } from "./db/partnerPortal.js";
import { listBoardRows, listMonthRewardRows } from "./db/rewardHistory.js";
import { getMonthlySettlementSummary, exportPartnerSettlementCsv } from "./db/partnerSettlementExport.js";
import { listPartnerSettlementsForMonth } from "./db/partnerSettlements.js";
import { monthKeyKst } from "../shared/kst.js";

const YM = monthKeyKst();

describe("S3 settlement.consistency.test — 소비자 4곳 단일 계산 일치 검증", () => {
  beforeEach(() => {
    clearProjectionCache();
    mockCommissionTable = [
      { track: "contract", minCount: 0, perUnitKrw: 200000, label: "기본 계약" },
      { track: "referral", minCount: 0, perUnitKrw: 100000, label: "기본 소개" },
    ];

    // Settlements collection
    store.settlements = {
      [YM]: { status: "open", yearMonth: YM },
    };

    // Referral codes
    store.referralCodes = {
      P_CONFIRMED: {
        code: "P_CONFIRMED",
        partnerId: "partner_conf",
        ownerName: "확정파트너",
        cowaySellerCode: "CW_CONF",
        branchId: "main",
        enabled: true,
      },
      P_DRAFT: {
        code: "P_DRAFT",
        partnerId: "partner_draft",
        ownerName: "미확정파트너",
        cowaySellerCode: "CW_DRAFT",
        branchId: "main",
        enabled: true,
      },
    };

    // 1. 확정 파트너 1: partnerSettlements 스냅샷
    store.partnerSettlements = {
      [`${YM}_P_CONFIRMED`]: {
        yearMonth: YM,
        partnerId: "P_CONFIRMED",
        code: "P_CONFIRMED",
        status: "confirmed",
        confirmedAt: "2026-10-15T00:00:00.000Z",
        snapshot: {
          partnerId: "P_CONFIRMED",
          code: "P_CONFIRMED",
          partnerName: "확정파트너",
          grossAmount: 400000,
          incomeTax: 12000,
          localIncomeTax: 1200,
          withholding: 13200,
          netPayout: 386800,
          contracts: 2,
          referrals: 0,
          status: "confirmed",
          bankName: "국민은행",
          accountNumber: "123-456",
          items: [
            { consultationId: "c_conf_1", track: "contract", amount: 200000, mode: "tier" },
            { consultationId: "c_conf_2", track: "contract", amount: 200000, mode: "tier" },
          ],
        },
      },
    };

    // 2. 미확정 파트너 1: legacy 계약 2 + tier 소개 1 + product_category 계약 1 + 공제 1
    store.consultationRequests = {
      // legacy 계약 1 & 2 (rewardPricingMode 없음)
      c_legacy_1: {
        rewardPayableMonth: YM,
        referralCode: "P_DRAFT",
        rewardTrack: "contract",
        rewardStatus: "approved",
        leadStage: "won",
      },
      c_legacy_2: {
        rewardPayableMonth: YM,
        referralCode: "P_DRAFT",
        rewardTrack: "contract",
        rewardStatus: "approved",
        leadStage: "won",
      },
      // tier 소개 1
      c_tier_ref: {
        rewardPayableMonth: YM,
        referralCode: "P_DRAFT",
        rewardTrack: "referral",
        rewardStatus: "approved",
        rewardPricingMode: "tier",
        leadStage: "won",
      },
      // product_category 계약 1 (단가 150,000)
      c_prod_cat: {
        rewardPayableMonth: YM,
        referralCode: "P_DRAFT",
        rewardTrack: "contract",
        rewardStatus: "approved",
        rewardPricingMode: "product_category",
        rewardPricingSnapshot: { amount: 150000 },
        leadStage: "won",
      },
    };

    // 공제 1 (-50,000)
    store.rewardAdjustments = {
      adj_draft: {
        consultationId: "c_adj_1",
        partnerCode: "P_DRAFT",
        applyMonth: YM,
        amount: -50000,
        status: "approved",
      },
    };
  });

  it("1. 포털·보드·CSV·순위 4곳의 파트너별 gross, 세금, net이 완전히 일치한다", async () => {
    // Expected P_CONFIRMED: gross 400,000, tax 13,200, net 386,800
    // Expected P_DRAFT: fixed 150,000 + tier(2*200k + 1*100k = 500k) - 50k = 600,000 gross
    //                   tax 600,000 * 3.3% = 19,800, net = 580,200

    // ① 포털 (partnerPortal)
    const portalConf = await getPartnerPortalSummary("partner_conf", "P_CONFIRMED");
    const portalDraft = await getPartnerPortalSummary("partner_draft", "P_DRAFT");

    expect(portalConf.monthlySettlements[0].grossAmount).toBe(400000);
    expect(portalConf.monthlySettlements[0].withholdingTax).toBe(13200);
    expect(portalConf.monthlySettlements[0].netAmount).toBe(386800);

    expect(portalDraft.stats.commissionTotal).toBe(600000);
    expect(portalDraft.stats.contracts).toBe(3); // 2 legacy + 1 product_category
    expect(portalDraft.stats.referrals).toBe(1);

    // ② 정산 보드 (rewardHistory)
    const boardRows = await listBoardRows(YM);
    const boardConf = boardRows.items.find((i) => i.partnerId === "P_CONFIRMED");
    const boardDraft = boardRows.items.find((i) => i.partnerId === "P_DRAFT");

    expect(boardConf?.estimated).toBe(400000);
    expect(boardConf?.hqAmount).toBe(386800);
    expect((boardConf?.estimated ?? 0) - (boardConf?.hqAmount ?? 0)).toBe(13200);

    expect(boardDraft?.estimated).toBe(600000);
    expect(boardDraft?.hqAmount).toBe(580200);
    expect((boardDraft?.estimated ?? 0) - (boardDraft?.hqAmount ?? 0)).toBe(19800);

    const monthRows = await listMonthRewardRows(YM);
    const mConf = monthRows.rows.find((r) => r.partnerCode === "P_CONFIRMED");
    const mDraft = monthRows.rows.find((r) => r.partnerCode === "P_DRAFT");
    expect(mConf?.grossAmount).toBe(400000);
    expect(mConf?.netAmount).toBe(386800);
    expect(mDraft?.grossAmount).toBe(600000);
    expect(mDraft?.netAmount).toBe(580200);

    // ③ CSV (partnerSettlementExport)
    const csvSummary = await getMonthlySettlementSummary(YM);
    if (!("records" in csvSummary)) throw new Error("csvSummary unconfigured");
    const csvConf = csvSummary.records.find((r) => r.code === "P_CONFIRMED");
    const csvDraft = csvSummary.records.find((r) => r.code === "P_DRAFT");

    expect(csvConf?.grossAmount).toBe(400000);
    expect(csvConf?.incomeTax! + csvConf?.localIncomeTax!).toBe(13200);
    expect(csvConf?.netPayout).toBe(386800);

    expect(csvDraft?.grossAmount).toBe(600000);
    expect(csvDraft?.incomeTax! + csvDraft?.localIncomeTax!).toBe(19800);
    expect(csvDraft?.netPayout).toBe(580200);

    // ④ 실적 순위 (partnerSettlements / leaderboard)
    const settlementsList = await listPartnerSettlementsForMonth(YM);
    const sConf = settlementsList.find((p) => p.partnerId === "P_CONFIRMED");
    const sDraft = settlementsList.find((p) => p.partnerId === "P_DRAFT");

    expect(sConf?.estimated).toBe(400000);
    expect(sConf?.hqAmount).toBe(386800);
    expect(sDraft?.estimated).toBe(600000);
    expect(sDraft?.hqAmount).toBe(580200);

    // 완전 일치 확인: 4곳의 gross / tax / net 이 단 1원도 다르지 않음
    expect(portalConf.monthlySettlements[0].grossAmount).toBe(boardConf?.estimated);
    expect(boardConf?.estimated).toBe(csvConf?.grossAmount);
    expect(csvConf?.grossAmount).toBe(sConf?.estimated);

    expect(portalConf.monthlySettlements[0].netAmount).toBe(boardConf?.hqAmount);
    expect(boardConf?.hqAmount).toBe(csvConf?.netPayout);
    expect(csvConf?.netPayout).toBe(sConf?.hqAmount);

    expect(portalDraft.stats.commissionTotal).toBe(boardDraft?.estimated);
    expect(boardDraft?.estimated).toBe(csvDraft?.grossAmount);
    expect(csvDraft?.grossAmount).toBe(sDraft?.estimated);

    expect(boardDraft?.hqAmount).toBe(csvDraft?.netPayout);
    expect(csvDraft?.netPayout).toBe(sDraft?.hqAmount);
  });

  it("2. 확정 파트너는 구간표를 바꿔도 snapshot 숫자 그대로 불변", async () => {
    // 구간표 단가를 대폭 변경 (계약 200,000 -> 900,000, 소개 100,000 -> 500,000)
    mockCommissionTable = [
      { track: "contract", minCount: 0, perUnitKrw: 900000, label: "대폭 인상 계약" },
      { track: "referral", minCount: 0, perUnitKrw: 500000, label: "대폭 인상 소개" },
    ];
    clearProjectionCache();

    // ① 포털 확정 파트너 불변
    const portalConf = await getPartnerPortalSummary("partner_conf", "P_CONFIRMED");
    expect(portalConf.monthlySettlements[0].grossAmount).toBe(400000);
    expect(portalConf.monthlySettlements[0].netAmount).toBe(386800);

    // ② 정산 보드 확정 파트너 불변
    const boardRows = await listBoardRows(YM);
    const boardConf = boardRows.items.find((i) => i.partnerId === "P_CONFIRMED");
    expect(boardConf?.estimated).toBe(400000);
    expect(boardConf?.hqAmount).toBe(386800);

    // ③ CSV 확정 파트너 불변
    const csvSummary = await getMonthlySettlementSummary(YM);
    if (!("records" in csvSummary)) throw new Error("csvSummary unconfigured");
    const csvConf = csvSummary.records.find((r) => r.code === "P_CONFIRMED");
    expect(csvConf?.grossAmount).toBe(400000);
    expect(csvConf?.netPayout).toBe(386800);

    // ④ 실적 순위 확정 파트너 불변
    const settlementsList = await listPartnerSettlementsForMonth(YM);
    const sConf = settlementsList.find((p) => p.partnerId === "P_CONFIRMED");
    expect(sConf?.estimated).toBe(400000);
    expect(sConf?.hqAmount).toBe(386800);
  });

  it("3. 변형 (a) projection gross 0·건수 1인 파트너가 포털·보드·CSV·요약에서 같은 금액 (0원)", async () => {
    // P_ZERO 파트너 추가: 1건 계약이 있지만 단가 0원으로 gross가 0원인 파트너
    store.referralCodes.P_ZERO = {
      code: "P_ZERO",
      partnerId: "partner_zero",
      ownerName: "제로파트너",
      cowaySellerCode: "CW_ZERO",
      branchId: "main",
      enabled: true,
    };
    store.consultationRequests.c_zero = {
      rewardPayableMonth: YM,
      referralCode: "P_ZERO",
      rewardTrack: "contract",
      rewardStatus: "approved",
      rewardPricingMode: "product_category",
      rewardPricingSnapshot: { amount: 0 },
      leadStage: "won",
    };
    clearProjectionCache();

    // ① 포털 (partnerPortal)
    const portalZero = await getPartnerPortalSummary("partner_zero", "P_ZERO");
    // ② 정산 보드 (rewardHistory)
    const boardRows = await listBoardRows(YM);
    const boardZero = boardRows.items.find((i) => i.partnerId === "P_ZERO");
    // ③ CSV export 및 요약 (partnerSettlementExport)
    const csvSummary = await getMonthlySettlementSummary(YM);
    if (!("records" in csvSummary)) throw new Error("csvSummary unconfigured");
    const csvZero = csvSummary.records.find((r) => r.code === "P_ZERO");
    // ④ 월간 보드 행 (rewardHistory listMonthRewardRows)
    const monthRows = await listMonthRewardRows(YM);
    const mZero = monthRows.rows.find((r) => r.partnerCode === "P_ZERO");

    // 건수는 1건이지만 금액은 모두 0원으로 일치
    expect(portalZero.stats.contracts).toBe(1);
    expect(portalZero.stats.commissionTotal).toBe(0);
    expect(portalZero.stats.pendingCommission).toBe(0);

    expect(boardZero?.contracts).toBe(1);
    expect(boardZero?.estimated).toBe(0);
    expect(boardZero?.hqAmount).toBe(0);

    expect(csvZero?.usageCount).toBe(1);
    expect(csvZero?.grossAmount).toBe(0);
    expect(csvZero?.netPayout).toBe(0);

    expect(mZero?.contracts).toBe(1);
    expect(mZero?.grossAmount).toBe(0);
    expect(mZero?.netAmount).toBe(0);

    // 4곳의 gross 금액이 0원으로 완전 일치 (포털이 임의 구간표 재계산으로 금액을 뻥튀기하지 않음)
    expect(portalZero.stats.commissionTotal).toBe(boardZero?.estimated);
    expect(boardZero?.estimated).toBe(csvZero?.grossAmount);
    expect(csvZero?.grossAmount).toBe(mZero?.grossAmount);
  });

  it("4. 변형 (b) 구간표를 바꿔도 settlementSummary 금액이 projection과 완벽히 일치", async () => {
    // 구간표 단가 변경
    mockCommissionTable = [
      { track: "contract", minCount: 0, perUnitKrw: 770000, label: "인상 계약" },
      { track: "referral", minCount: 0, perUnitKrw: 330000, label: "인상 소개" },
    ];
    clearProjectionCache();

    const proj = await getMonthProjection(YM);
    const summary = await getMonthlySettlementSummary(YM);
    if (!("records" in summary)) throw new Error("summary unconfigured");

    // summary 총액과 projection 총액이 완벽히 일치
    const projGross = proj.reduce((sum, p) => sum + p.gross, 0);
    const projNet = proj.reduce((sum, p) => sum + p.net, 0);
    const projDeals = proj.reduce((sum, p) => sum + (p.usageCount ?? (p.contracts + p.referrals)), 0);

    expect(summary.totalDeals).toBe(projDeals);
    expect(summary.totalGrossAmount).toBe(projGross);
    expect(summary.totalNetAmount).toBe(projNet);

    for (const r of summary.records) {
      const p = proj.find((item) => item.partnerCode === r.code);
      expect(p).toBeDefined();
      expect(r.grossAmount).toBe(p?.gross);
      expect(r.netPayout).toBe(p?.net);
    }
  });
});
