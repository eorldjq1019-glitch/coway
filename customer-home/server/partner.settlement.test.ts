import { describe, expect, it, vi, beforeEach } from "vitest";
import { computeReferralPayout, getMonthlySettlementSummary } from "./db/partnerSettlementExport";
import * as partnerReferralsDb from "./db/partnerReferrals";
import * as partnerSettingsDb from "./db/partnerSettings";
import { DEFAULT_COMMISSION } from "../shared/commissionDefaults";

const consultationStore: Record<string, any> = {
  c1: { leadStage: "won" },
  c2: { leadStage: "won" },
  c3: { leadStage: "won" },
  c4: { leadStage: "won" },
};
const partnerSettlementsStore: Record<string, any> = {};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => {
      if (colName === "consultationRequests") {
        return {
          doc: vi.fn((docId: string) => ({
            get: vi.fn(async () => ({
              exists: Boolean(consultationStore[docId]),
              data: () => consultationStore[docId],
            })),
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
              const docs = paged.map(([id, d]) => ({
                id,
                data: () => d,
                ref: { id },
              }));
              return { docs, empty: docs.length === 0 };
            }),
          };
          return query;
        };
        return {
          where: vi.fn((field: string, op: string, val: any) => createQuery().where(field, op, val)),
          limit: vi.fn((num: number) => createQuery().limit(num)),
          orderBy: vi.fn((field?: any) => createQuery().orderBy(field)),
          get: vi.fn(async () => createQuery().get()),
        };
      }
      return {
        doc: vi.fn(() => ({ get: vi.fn(async () => ({ exists: false })), set: vi.fn() })),
        where: vi.fn(() => ({ get: vi.fn(async () => ({ docs: [], empty: true })), limit: vi.fn(() => ({ get: vi.fn(async () => ({ docs: [], empty: true })) })) })),
      };
    }),
  },
}));

describe("파트너스 정산 집계 및 3.3% 원천징수 정밀 산식 검증 (D3/R17)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(partnerSettingsDb, "getCommissionTiers").mockResolvedValue([
      { track: "contract", minCount: 0, perUnitKrw: DEFAULT_COMMISSION.perUnitKrw, label: "T1" },
      { track: "referral", minCount: 0, perUnitKrw: 50000, label: "R1" },
    ] as any);
  });

  it("computeReferralPayout: 1원 단위 절사 및 3.3% 원천징수 정확성 검증", () => {
    // 7건 * 50,000원 = 350,000원 (수동 단가 파라미터 전달 시)
    const payout7 = computeReferralPayout(7, 50000);
    expect(payout7.grossAmount).toBe(350000);
    expect(payout7.incomeTax).toBe(10500); // 3%
    expect(payout7.localIncomeTax).toBe(1050); // 0.3%
    expect(payout7.netPayout).toBe(338450); // 96.7%
    expect(payout7.netPayout + payout7.incomeTax + payout7.localIncomeTax).toBe(payout7.grossAmount);

    // 1건 * 50,000원 = 50,000원
    const payout1 = computeReferralPayout(1, 50000);
    expect(payout1.grossAmount).toBe(50000);
    expect(payout1.incomeTax).toBe(1500);
    expect(payout1.localIncomeTax).toBe(150);
    expect(payout1.netPayout).toBe(48350);
    expect(payout1.netPayout + payout1.incomeTax + payout1.localIncomeTax).toBe(50000);

    // tiers 기본 수수료(180,000원) 생략 시 단일 출처 적용
    const payoutDefault = computeReferralPayout(1);
    expect(payoutDefault.grossAmount).toBe(180000);
    expect(payoutDefault.incomeTax).toBe(5400);
    expect(payoutDefault.localIncomeTax).toBe(540);
    expect(payoutDefault.netPayout).toBe(174060);
    expect(payoutDefault.netPayout + payoutDefault.incomeTax + payoutDefault.localIncomeTax).toBe(180000);
  });

  it("getMonthlySettlementSummary: 파트너별 월별 실적 집합 및 합산 무결성 검증", async () => {
    const mockCodes = [
      { id: "c1", code: "CW0001", ownerName: "파트너김", enabled: true, createdAt: new Date() },
      { id: "c2", code: "CW0002", ownerName: "파트너이", enabled: true, createdAt: new Date() },
    ];

    const mockUsages = [
      { id: "u1", referralCode: "CW0001", customerName: "고객1", monthlyTotal: 35000, productIds: ["p1"], createdAt: new Date("2026-09-02T10:00:00Z"), consultationId: "c1" },
      { id: "u2", referralCode: "CW0001", customerName: "고객2", monthlyTotal: 42000, productIds: ["p2"], createdAt: new Date("2026-09-03T11:00:00Z"), consultationId: "c2" },
      { id: "u3", referralCode: "CW0002", customerName: "고객3", monthlyTotal: 29000, productIds: ["p3"], createdAt: new Date("2026-09-03T12:00:00Z"), consultationId: "c3" },
      // 다른 달(8월) 실적은 이번달 9월 집계에서 제외되어야 함
      { id: "u4", referralCode: "CW0001", customerName: "고객4", monthlyTotal: 50000, productIds: ["p4"], createdAt: new Date("2026-08-15T09:00:00Z"), consultationId: "c4" },
    ];

    vi.spyOn(partnerReferralsDb, "listReferralCodes").mockResolvedValue(mockCodes as any);
    vi.spyOn(partnerReferralsDb, "listReferralUsages").mockResolvedValue(mockUsages as any);

    const summary = await getMonthlySettlementSummary("2026-09");

    expect(summary.yearMonth).toBe("2026-09");
    expect(summary.totalDeals).toBe(3); // 9월 실적만 합산 (2건 + 1건)
    expect(summary.totalGrossAmount).toBe(540000); // 3건 * 180,000원 (tiers 기본 단가)

    const partnerKim = summary.records.find((r) => r.code === "CW0001");
    expect(partnerKim).toBeDefined();
    expect(partnerKim?.usageCount).toBe(2);
    expect(partnerKim?.grossAmount).toBe(360000); // 2건 * 180,000원
    expect(partnerKim?.netPayout).toBe(348120);

    const partnerLee = summary.records.find((r) => r.code === "CW0002");
    expect(partnerLee).toBeDefined();
    expect(partnerLee?.usageCount).toBe(1);
    expect(partnerLee?.grossAmount).toBe(180000); // 1건 * 180,000원
    expect(partnerLee?.netPayout).toBe(174060);

    expect(summary.totalNetAmount + summary.totalTaxAmount).toBe(summary.totalGrossAmount);
  });
});
