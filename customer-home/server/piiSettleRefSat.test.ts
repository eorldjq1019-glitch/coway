import { describe, expect, it, vi, beforeEach } from "vitest";
import { encryptLeadField, decryptLeadField } from "./db/leadCrypto.js";

// Mock firestore
const store: Record<string, Record<string, any>> = {};

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      collection: (colName: string) => {
        if (!store[colName]) store[colName] = {};
        return {
          doc: (docId: string) => {
            return {
              id: docId,
              get: async () => ({
                id: docId,
                exists: Boolean(store[colName][docId]),
                data: () => store[colName][docId],
              }),
              set: async (data: any, options?: any) => {
                if (options?.merge && store[colName][docId]) {
                  store[colName][docId] = { ...store[colName][docId], ...data };
                } else {
                  store[colName][docId] = data;
                }
              },
              update: async (data: any) => {
                if (store[colName][docId]) {
                  store[colName][docId] = { ...store[colName][docId], ...data };
                }
              },
              create: async (data: any) => {
                if (store[colName][docId]) {
                  const err: any = new Error("ALREADY_EXISTS");
                  err.code = 6;
                  throw err;
                }
                store[colName][docId] = data;
              },
            };
          },
          add: async (data: any) => {
            const id = `mock_id_${Math.random().toString(36).substring(2, 9)}`;
            store[colName][id] = data;
            return { id };
          },
          where: (field: string, op: string, val: any) => {
            const getDocs = async () => {
              const docs = Object.entries(store[colName] || {})
                .filter(([_, d]) => d && d[field] === val)
                .map(([id, d]) => ({
                  id,
                  data: () => d,
                  ref: { id },
                }));
              return { docs, empty: docs.length === 0 };
            };
            return {
              get: getDocs,
              limit: () => ({ get: getDocs }),
              orderBy: () => ({ limit: () => ({ get: getDocs }), get: getDocs }),
            };
          },
          get: async () => {
            const docs = Object.entries(store[colName] || {}).map(([id, d]) => ({
              id,
              data: () => d,
              ref: { id },
            }));
            return { docs, empty: docs.length === 0 };
          },
          orderBy: () => ({
            limit: () => ({ get: async () => ({ docs: Object.entries(store[colName] || {}).map(([id, d]) => ({ id, data: () => d })), empty: false }) }),
            get: async () => ({ docs: Object.entries(store[colName] || {}).map(([id, d]) => ({ id, data: () => d })), empty: false }),
          }),
        };
      },
      batch: () => {
        const ops: Array<() => Promise<void>> = [];
        return {
          set: (ref: any, data: any, opt?: any) => {
            ops.push(async () => { await ref.set(data, opt); });
          },
          commit: async () => {
            for (const op of ops) await op();
          },
        };
      },
      runTransaction: async (cb: any) => {
        const tx = {
          get: async (ref: any) => ref.get(),
          set: async (ref: any, data: any, opt?: any) => ref.set(data, opt),
          update: async (ref: any, data: any) => ref.update(data),
        };
        return cb(tx);
      },
    },
  };
});

vi.mock("./db/partnerBankAccounts.js", () => ({
  getDecryptedBankAccountForExport: async (partnerId: string) => {
    if (partnerId === "p1") {
      return { bankName: "신한은행", accountNumber: "110-123-456789" };
    }
    return null;
  },
  readBankAccountForSettlement: async (partnerId: string) => {
    if (partnerId === "p1") {
      return { state: "ok" as const, bankName: "신한은행", accountNumber: "110-123-456789", accountHolder: "홍길동" };
    }
    return { state: "none" as const };
  },
}));

vi.mock("./db/partnerSettings.js", () => ({
  getCommissionTable: async () => [
    { track: "contract", minCount: 0, perUnitKrw: 180000 },
    { track: "referral", minCount: 0, perUnitKrw: 50000 },
  ],
  getCommissionTiers: async () => [
    { track: "contract", minCount: 0, perUnitKrw: 180000 },
    { track: "referral", minCount: 0, perUnitKrw: 50000 },
  ],
  computeCommission: (_tiers: any, input: { contracts: number; referrals: number }) => ({
    grossAmount: input.contracts * 180000,
    contractPerUnit: 180000,
    referralPerUnit: 50000,
  }),
}));

vi.mock("./db/partnerReferrals.js", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    listReferralCodes: async () => Object.entries(store["referralCodes"] || {}).map(([id, d]) => ({ id, ...d })),
  };
});

vi.mock("./_core/monitoring.js", () => ({
  captureServerError: vi.fn(),
}));

vi.mock("./db/admin.js", () => ({
  createAuditLog: vi.fn(async () => ({})),
}));

vi.mock("./rateLimit.js", () => ({
  assertRateLimit: vi.fn(async () => ({})),
}));

vi.mock("./db/crm.js", () => ({
  getConsultationRequestByPortalToken: async (token: string) => {
    const doc = Object.values(store["consultationRequests"] || {}).find((d: any) => d.portalToken === token);
    return doc || null;
  },
}));

import { confirmSettlement } from "./db/partnerSettlements.js";
import { exportPartnerSettlementCsv } from "./db/partnerSettlementExport.js";
import { partnerSettlementRouter } from "./routers/partnerSettlementRouter.js";
import { recordReferralUsage } from "./db/referrals.js";
import { listReferralUsages } from "./db/partnerReferrals.js";
import { submitSatisfaction, getSatisfactionByConsultation } from "./db/satisfaction.js";
import { appointmentsRouter } from "./routers/appointments.js";

describe("FX-B2: 정산 계좌·추천 손님 이름·만족도 이름/의견 봉투 암호화 검증 테스트", () => {
  beforeEach(() => {
    for (const col of Object.keys(store)) {
      delete store[col];
    }
  });

  it("(a) 정산 확정 후 저장 snapshot.accountNumber 가 enc:v1·복호화하면 원 계좌", async () => {
    store["referralUsages"] = {
      u1: { id: "u1", referralCode: "p1", consultationId: "c1", partnerId: "p1", createdAt: new Date("2026-10-05T00:00:00Z") },
    };
    store["consultationRequests"] = {
      c1: { leadStage: "won", name: "홍길동" },
    };

    const res = await confirmSettlement("2026-10", "admin-1", "idemp-1", { partnerId: "p1" });
    expect(res.snapshot).toBeDefined();
    expect(res.snapshot.accountNumber).toMatch(/^enc:v1:/);
    expect(decryptLeadField(res.snapshot.accountNumber, false)).toBe("110-123-456789");
    const rawSettlement = store["partnerSettlements"]["2026-10_p1"];
    expect(rawSettlement.snapshot.accountNumber).toMatch(/^enc:v1:/);
  });

  it("(b) CSV 출력에 원 계좌 평문, 옛 평문 snapshot 도 그대로 출력", async () => {
    store["referralCodes"] = {
      c1: { code: "P1_CODE", ownerId: "p1", ownerName: "파트너1", enabled: true },
      c2: { code: "P2_CODE", ownerId: "p2", ownerName: "파트너2", enabled: true },
    };
    store["partnerSettlements"] = {
      "2026-10_p1": {
        yearMonth: "2026-10", partnerId: "p1", code: "P1_CODE",
        snapshot: {
          code: "P1_CODE", partnerName: "파트너1", bankName: "신한은행",
          accountNumber: encryptLeadField("110-123-456789"), grossAmount: 180000, netPayout: 174060, contracts: 1,
        },
      },
      "2026-10_p2": {
        yearMonth: "2026-10", partnerId: "p2", code: "P2_CODE",
        snapshot: {
          code: "P2_CODE", partnerName: "파트너2", bankName: "국민은행",
          accountNumber: "999-888-777666", grossAmount: 180000, netPayout: 174060, contracts: 1,
        },
      },
    };

    const csvRes = await exportPartnerSettlementCsv({ year: 2026, month: 10, actorId: "admin-1" });
    expect(csvRes.csvContent).toContain("신한은행 110-123-456789");
    expect(csvRes.csvContent).toContain("국민은행 999-888-777666");
  });

  it("(c) confirm 응답 snapshot 에 accountNumber 키 없음", async () => {
    store["referralCodes"] = {
      p1: { code: "p1", ownerId: "p1", partnerId: "p1", partnerName: "파트너1", enabled: true },
    };
    store["settlements"] = {
      "2026-10": { status: "closed", yearMonth: "2026-10" },
    };
    store["referralUsages"] = {
      u1: { id: "u1", referralCode: "p1", consultationId: "c1", partnerId: "p1", createdAt: new Date("2026-10-05T00:00:00Z") },
    };
    store["consultationRequests"] = {
      c1: {
        leadStage: "won",
        name: "홍길동",
        rewardPayableMonth: "2026-10",
        rewardStatus: "approved",
        rewardTrack: "contract",
        referralCode: "p1",
        rewardContractNo: "AB123456",
      },
    };

    const caller = partnerSettlementRouter.createCaller({
      user: { openId: "admin-1", role: "president" },
    } as any);

    const res = await caller.confirm({ yearMonth: "2026-10", partnerId: "p1" });
    expect(res.success).toBe(true);
    expect(res.snapshot).toBeDefined();
    expect(res.snapshot.accountNumber).toBeUndefined();
    expect(res.snapshot.partnerId).toBe("p1");
  });

  it("(d) recordReferralUsage 저장값 enc:v1, listReferralUsages 결과 평문", async () => {
    await recordReferralUsage({
      referralCode: "CW123",
      consultationId: "c-100",
      customerName: "강감찬",
      monthlyTotal: 30000,
      productIds: ["p1"],
    });

    const rawUsage = Object.values(store["referralUsages"])[0];
    expect(rawUsage.customerName).toMatch(/^enc:v1:/);

    const usages = await listReferralUsages("CW123");
    expect(usages.length).toBe(1);
    expect(usages[0].customerName).toBe("강감찬");
  });

  it("(e) 만족도 저장 customerName·comment enc:v1·상담 문서 satisfaction.comment enc:v1, 조회 결과 평문", async () => {
    await submitSatisfaction({
      consultationId: "c-200",
      rating: 5,
      comment: "매우 만족합니다",
      customerName: "을지문덕",
    });

    const rawSat = store["satisfactionSurveys"]["c-200"];
    expect(rawSat.comment).toMatch(/^enc:v1:/);
    expect(rawSat.customerName).toMatch(/^enc:v1:/);

    const rawConsult = store["consultationRequests"]["c-200"];
    expect(rawConsult.satisfaction.comment).toMatch(/^enc:v1:/);

    const fetched = await getSatisfactionByConsultation("c-200");
    expect(fetched).not.toBeNull();
    expect(fetched?.comment).toBe("매우 만족합니다");
    expect(fetched?.customerName).toBe("을지문덕");

    // batch 커밋 실패 시 둘 다 저장 안 됨
    const firestoreModule = await import("./_core/firestore.js");
    const batchSpy = vi.spyOn(firestoreModule.firestore, "batch").mockReturnValueOnce({
      set: () => {},
      commit: async () => { throw new Error("Batch failed"); },
    } as any);
    await expect(submitSatisfaction({ consultationId: "c-fail", rating: 5, comment: "test" })).rejects.toThrow("Batch failed");
    expect(store["satisfactionSurveys"]["c-fail"]).toBeUndefined();
    expect(store["consultationRequests"]["c-fail"]).toBeUndefined();
    batchSpy.mockRestore();

    // consultation.name 복호화 실패 시 customerName 이 null 로 저장
    store["consultationRequests"]["c-bad"] = { id: "c-bad", name: "enc:v1:corrupted:data:bad", portalToken: "token-bad-12345678901234567890" };
    const callerBad = appointmentsRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    await callerBad.submitSatisfaction({ portalToken: "token-bad-12345678901234567890", rating: 4 });
    const rawBadSat = store["satisfactionSurveys"]["c-bad"];
    expect(rawBadSat.customerName).toBeNull();
  });

  it("(f) consultation.name 이 enc:v1 일 때 만족도 customerName 이 원 이름(암호문의 재암호화 아님)", async () => {
    const encName = encryptLeadField("신사임당");
    store["consultationRequests"] = {
      "c-300": { id: "c-300", name: encName, portalToken: "token-300-12345678901234567890" },
    };

    const caller = appointmentsRouter.createCaller({
      req: { ip: "127.0.0.1" },
    } as any);

    await caller.submitSatisfaction({
      portalToken: "token-300-12345678901234567890",
      rating: 5,
      comment: "친절합니다",
    });

    const rawSat = store["satisfactionSurveys"]["c-300"];
    const decryptedName = decryptLeadField(rawSat.customerName, false);
    expect(decryptedName).toBe("신사임당");
    expect(decryptedName).not.toContain("enc:v1:");
  });
});
