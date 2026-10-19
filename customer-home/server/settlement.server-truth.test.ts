import { describe, it, expect, vi, beforeEach } from "vitest";
import { closeMonth, confirmSettlement, markPaid, getMonthlySettlement, isWonLead } from "./db/partnerSettlements.js";
import * as partnerReferralsDb from "./db/partnerReferrals.js";
import * as partnerSettingsDb from "./db/partnerSettings.js";

const settlementsStore: Record<string, any> = {};
const partnerSettlementsStore: Record<string, any> = {};
const consultationStore: Record<string, any> = {};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
      const tx = {
        get: async (ref: any) => ref.get(),
        set: async (ref: any, d: any, o?: any) => ref.set(d, o),
        update: async (ref: any, d: any) => ref.set(d, { merge: true }),
      };
      return cb(tx);
    }),
    collection: vi.fn((colName: string) => {
      if (colName === "settlements") {
        return {
          doc: vi.fn((id: string) => ({
            get: vi.fn(async () => ({ exists: Boolean(settlementsStore[id]), data: () => settlementsStore[id] })),
            set: vi.fn(async (d: any) => { settlementsStore[id] = { ...(settlementsStore[id] || {}), ...d }; }),
          })),
        };
      }
      if (colName === "partnerSettlements") {
        const createQuery = () => {
          const filters: Array<{ field: string; op: string; val: any }> = [];
          const q: any = {
            where: vi.fn((field: string, op: string, val: any) => { filters.push({ field, op, val }); return q; }),
            limit: vi.fn(() => q),
            orderBy: vi.fn(() => q),
            startAfter: vi.fn(() => q),
            get: vi.fn(async () => {
              const matching = Object.entries(partnerSettlementsStore).filter(([id, data]) => {
                return filters.every((f) => (f.op === "==" ? data[f.field] === f.val : true));
              });
              return {
                empty: matching.length === 0,
                docs: matching.map(([id, data]) => {
                  const refObj: any = {
                    id,
                    get: vi.fn(async () => ({ exists: Boolean(partnerSettlementsStore[id]), data: () => partnerSettlementsStore[id], ref: refObj })),
                    set: vi.fn(async (d: any) => { partnerSettlementsStore[id] = { ...(partnerSettlementsStore[id] || {}), ...d }; }),
                    update: vi.fn(async (d: any) => { partnerSettlementsStore[id] = { ...(partnerSettlementsStore[id] || {}), ...d }; }),
                  };
                  return { id, data: () => data, ref: refObj };
                }),
              };
            }),
          };
          return q;
        };
        return {
          doc: vi.fn((id: string) => {
            const refObj: any = {
              id,
              get: vi.fn(async () => ({ exists: Boolean(partnerSettlementsStore[id]), data: () => partnerSettlementsStore[id], ref: refObj })),
              set: vi.fn(async (d: any) => { partnerSettlementsStore[id] = { ...(partnerSettlementsStore[id] || {}), ...d }; }),
              update: vi.fn(async (d: any) => { partnerSettlementsStore[id] = { ...(partnerSettlementsStore[id] || {}), ...d }; }),
            };
            return refObj;
          }),
          where: vi.fn((field: string, op: string, val: any) => createQuery().where(field, op, val)),
          limit: vi.fn(() => createQuery()),
          orderBy: vi.fn(() => createQuery()),
          get: vi.fn(async () => createQuery().get()),
        };
      }
      if (colName === "consultationRequests") {
        const cq: any = {
          limit: vi.fn(() => cq),
          orderBy: vi.fn(() => cq),
          where: vi.fn(() => cq),
          get: vi.fn(async () => ({
            docs: Object.entries(consultationStore).map(([id, data]) => ({ id, data: () => data })),
          })),
          doc: vi.fn((id: string) => ({
            get: vi.fn(async () => ({ exists: Boolean(consultationStore[id]), data: () => consultationStore[id] })),
          })),
        };
        return cq;
      }
      const dummyQ: any = {
        doc: vi.fn(() => ({ get: vi.fn(async () => ({ exists: false })), set: vi.fn() })),
        limit: vi.fn(() => dummyQ),
        orderBy: vi.fn(() => dummyQ),
        where: vi.fn(() => dummyQ),
        get: vi.fn(async () => ({ docs: [] })),
      };
      return dummyQ;
    }),
  },
}));

describe("COWAY-FIX-C: settlement.server-truth.test.ts", () => {
  const ym = "2026-10";

  beforeEach(() => {
    vi.restoreAllMocks();
    for (const k of Object.keys(settlementsStore)) delete settlementsStore[k];
    for (const k of Object.keys(partnerSettlementsStore)) delete partnerSettlementsStore[k];
    for (const k of Object.keys(consultationStore)) delete consultationStore[k];
  });

  it("Variant 1: 서버 진실 계산 — 원화 정수 절사 및 3.3% 원천징수 불변식 검증", async () => {
    vi.spyOn(partnerSettingsDb, "getCommissionTable").mockResolvedValue([
      { track: "contract", minCount: 0, perUnitKrw: 180000, label: "Tier1" },
      { track: "referral", minCount: 0, perUnitKrw: 50000, label: "Ref1" },
    ] as any);
    vi.spyOn(partnerSettingsDb, "getCommissionTiers").mockResolvedValue([
      { name: "Tier1", rate: 0.1, minLeads: 0, perUnitKrw: 180000 } as any,
    ]);
    vi.spyOn(partnerReferralsDb, "listReferralUsages").mockResolvedValue([
      { id: "u1", referralCode: "CODE_01", consultationId: "c1", createdAt: new Date("2026-10-05T00:00:00Z") } as any,
      { id: "u2", referralCode: "CODE_01", consultationId: "c2", createdAt: new Date("2026-10-06T00:00:00Z") } as any,
    ]);
    consultationStore["c1"] = { leadStage: "won" };
    consultationStore["c2"] = { leadStage: "installed" };

    const record = await closeMonth(ym, "admin-1");
    expect(record.totalContracts).toBe(2);
    expect(record.grossAmount).toBe(360000); // 2 * 180,000
    expect(record.withholdingTax).toBe(11880); // 3.3% of 360,000
    expect(record.netAmount).toBe(348120);
    expect(Number.isInteger(record.grossAmount)).toBe(true);
    expect(Number.isInteger(record.withholdingTax)).toBe(true);
    expect(Number.isInteger(record.netAmount)).toBe(true);
    expect(record.grossAmount).toBe(record.netAmount + record.withholdingTax);
  });

  it("Variant 2: 성사·취소·신규 필터링 및 consultationId 중복 제거 검증", async () => {
    vi.spyOn(partnerSettingsDb, "getCommissionTable").mockResolvedValue([
      { track: "contract", minCount: 0, perUnitKrw: 180000, label: "Tier1" },
      { track: "referral", minCount: 0, perUnitKrw: 50000, label: "Ref1" },
    ] as any);
    vi.spyOn(partnerSettingsDb, "getCommissionTiers").mockResolvedValue([
      { name: "Tier1", rate: 0.1, minLeads: 0, perUnitKrw: 180000 } as any,
    ]);
    consultationStore["won-1"] = { leadStage: "won" };
    consultationStore["contract-2"] = { leadStage: "installed" };
    consultationStore["cancelled-3"] = { leadStage: "lost" };
    consultationStore["new-4"] = { leadStage: "new" };

    vi.spyOn(partnerReferralsDb, "listReferralUsages").mockResolvedValue([
      { id: "u1", referralCode: "CW01", consultationId: "won-1", createdAt: new Date("2026-10-01T00:00:00Z") } as any,
      // 동일 consultationId 중복 인입 -> 1회만 카운트되어야 함
      { id: "u2", referralCode: "CW01", consultationId: "won-1", createdAt: new Date("2026-10-02T00:00:00Z") } as any,
      // 성사된 다른 건
      { id: "u3", referralCode: "CW01", consultationId: "contract-2", createdAt: new Date("2026-10-03T00:00:00Z") } as any,
      // 취소건 -> 제외
      { id: "u4", referralCode: "CW01", consultationId: "cancelled-3", createdAt: new Date("2026-10-04T00:00:00Z") } as any,
      // 신규(미성사)건 -> 제외
      { id: "u5", referralCode: "CW01", consultationId: "new-4", createdAt: new Date("2026-10-05T00:00:00Z") } as any,
    ]);

    expect(isWonLead({ leadStage: "won" })).toBe(true);
    expect(isWonLead({ leadStage: "installed" })).toBe(true);
    expect(isWonLead({ leadStage: "lost" })).toBe(false);
    expect(isWonLead({ leadStage: "new" })).toBe(false);

    const record = await closeMonth(ym, "admin-1");
    // 총 2건만 성사 인정 (won-1 1회 + contract-2 1회)
    expect(record.totalContracts).toBe(2);
    expect(record.grossAmount).toBe(360000);
  });

  it("Variant 3: 상태 분리 — 파트너 confirm이 월을 confirm하지 않으며, confirm 전 markPaid 거부", async () => {
    vi.spyOn(partnerSettingsDb, "getCommissionTable").mockResolvedValue([
      { track: "contract", minCount: 0, perUnitKrw: 180000, label: "Tier1" },
      { track: "referral", minCount: 0, perUnitKrw: 50000, label: "Ref1" },
    ] as any);
    await closeMonth(ym, "admin-1", { grossAmount: 500000, totalContracts: 2 });
    const closed = await getMonthlySettlement(ym);
    expect(closed?.status).toBe("closed");

    // 1. 파트너 단위 confirm 수행
    await confirmSettlement(ym, "admin-1", undefined, { partnerId: "partner-A" });

    // 파트너 정산 문서는 confirmed이지만 월 정산 문서는 여전히 closed여야 함 (상태 분리)
    const monthAfterPartnerConfirm = await getMonthlySettlement(ym);
    expect(monthAfterPartnerConfirm?.status).toBe("closed");

    // 2. 월이 confirm되지 않은 상태에서 markPaid 호출 시 예외 발생
    await expect(markPaid(ym, "admin-1")).rejects.toThrow("확정(confirmed)된 정산만 지급 완료 처리할 수 있습니다.");

    // 3. 월 confirm 수행 후 markPaid 정상 성공
    await confirmSettlement(ym, "admin-1");
    const monthConfirmed = await getMonthlySettlement(ym);
    expect(monthConfirmed?.status).toBe("confirmed");

    await markPaid(ym, "admin-1");
    const monthPaid = await getMonthlySettlement(ym);
    expect(monthPaid?.status).toBe("paid");
  });
});
