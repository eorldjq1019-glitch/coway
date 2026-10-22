import { describe, it, expect, vi, beforeEach } from "vitest";
import { listReferralUsages, listAttributionDisputes, recordAttributionDispute, resolveAttributionDispute } from "./db/partnerReferrals.js";
import { confirmSettlement } from "./db/partnerSettlements.js";
import * as partnerSettingsDb from "./db/partnerSettings.js";

const referralUsagesStore: Record<string, any> = {};
const attributionDisputesStore: Record<string, any> = {};
let shouldRejectUsagesQuery = false;
let shouldRejectDisputesQuery = false;
let writeCount = 0;
let auditLogs: any[] = [];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
      const tx = {
        get: async (ref: any) => ref.get(),
        set: async (ref: any, d: any, o?: any) => { writeCount++; return ref.set(d, o); },
        update: async (ref: any, d: any) => { writeCount++; return ref.update(d); },
      };
      return cb(tx);
    }),
    collection: vi.fn((colName: string) => {
      if (colName === "referralUsages") {
        const query: any = {
          where: vi.fn(() => query),
          orderBy: vi.fn(() => query),
          limit: vi.fn(() => query),
          get: vi.fn(async () => {
            if (shouldRejectUsagesQuery) throw new Error("FIRESTORE_USAGES_QUERY_FAILED");
            const docs = Object.entries(referralUsagesStore).map(([id, d]) => ({
              id,
              data: () => d,
            }));
            return { empty: docs.length === 0, docs };
          }),
        };
        return query;
      }
      if (colName === "attributionDisputes") {
        const query: any = {
          orderBy: vi.fn(() => query),
          limit: vi.fn(() => query),
          get: vi.fn(async () => {
            if (shouldRejectDisputesQuery) throw new Error("FIRESTORE_DISPUTES_QUERY_FAILED");
            const docs = Object.entries(attributionDisputesStore).map(([id, d]) => ({
              id,
              data: () => d,
            }));
            return { empty: docs.length === 0, docs };
          }),
          add: vi.fn(async (d: any) => {
            writeCount++;
            attributionDisputesStore["disp-1"] = d;
            return { id: "disp-1" };
          }),
          doc: vi.fn((id: string) => ({
            id,
            get: vi.fn(async () => {
              const d = attributionDisputesStore[id];
              return {
                exists: Boolean(d),
                id,
                data: () => (d ? { status: "open", firstCode: "CODE_A", lastCode: "CODE_B", ...d } : null),
              };
            }),
            set: vi.fn(async (d: any) => {
              writeCount++;
              attributionDisputesStore[id] = { ...(attributionDisputesStore[id] || {}), ...d };
            }),
          })),
        };
        return query;
      }
      const dummyColl: any = {
        doc: vi.fn((id: string) => ({
          id,
          get: vi.fn(async () => ({ exists: false, data: () => null })),
          set: vi.fn(async () => { writeCount++; }),
          update: vi.fn(async () => { writeCount++; }),
        })),
        where: vi.fn(() => dummyColl),
        limit: vi.fn(() => dummyColl),
        orderBy: vi.fn(() => dummyColl),
        get: vi.fn(async () => ({ docs: [], empty: true })),
        add: vi.fn(async (d: any) => { auditLogs.push(d); return { id: "log-1" }; }),
      };
      return dummyColl;
    }),
  },
}));

describe("partnerReferrals fail-closed error propagation tests", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    for (const k of Object.keys(referralUsagesStore)) delete referralUsagesStore[k];
    for (const k of Object.keys(attributionDisputesStore)) delete attributionDisputesStore[k];
    shouldRejectUsagesQuery = false;
    shouldRejectDisputesQuery = false;
    writeCount = 0;
    auditLogs = [];
  });

  it("1. listReferralUsages 에러 시 catch 삼킴 없이 에러 전파", { timeout: 5000 }, async () => {
    shouldRejectUsagesQuery = true;
    await expect(listReferralUsages("CODE_A")).rejects.toThrow("FIRESTORE_USAGES_QUERY_FAILED");
  });

  it("2. listAttributionDisputes 에러 시 catch 삼킴 없이 에러 전파", { timeout: 5000 }, async () => {
    shouldRejectDisputesQuery = true;
    await expect(listAttributionDisputes()).rejects.toThrow("FIRESTORE_DISPUTES_QUERY_FAILED");
  });

  it("3. confirmSettlement 시 usages 조회 reject 되면 confirm 전체 실패 (쓰기 0, 감사 0)", { timeout: 5000 }, async () => {
    shouldRejectUsagesQuery = true;
    vi.spyOn(partnerSettingsDb, "getCommissionTable").mockResolvedValue([
      { track: "contract", minCount: 0, perUnitKrw: 180000, label: "T1" },
      { track: "referral", minCount: 0, perUnitKrw: 50000, label: "R1" },
    ] as any);
    writeCount = 0;
    auditLogs = [];
    await expect(confirmSettlement("2026-10", "admin-1", undefined, { partnerId: "p1" }))
      .rejects.toThrow("FIRESTORE_USAGES_QUERY_FAILED");
    expect(writeCount).toBe(0);
    expect(auditLogs.length).toBe(0);
  });

  it("4. 분쟁 등록 및 해결 시 WORM/해결 정상 기록", { timeout: 5000 }, async () => {
    const disputeId = await recordAttributionDispute({ phone: "01012345678", firstCode: "CODE_A", lastCode: "CODE_B" });
    expect(disputeId).toBe("disp-1");
    expect(attributionDisputesStore["disp-1"].status).toBe("open");

    await resolveAttributionDispute("disp-1", "CODE_B", "admin-1");
    expect(attributionDisputesStore["disp-1"].status).toBe("resolved");
    expect(attributionDisputesStore["disp-1"].resolvedCode).toBe("CODE_B");
    expect(attributionDisputesStore["disp-1"].resolvedBy).toBe("admin-1");
  });
});
