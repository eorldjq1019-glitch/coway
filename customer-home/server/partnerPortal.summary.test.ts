import { describe, it, expect, vi, beforeEach } from "vitest";

let shouldFailFirestore = false;
let mockConsultations: any[] = [];
let mockSettlements: any[] = [];

vi.mock("firebase-admin/firestore", () => ({
  Timestamp: {
    fromDate: (d: Date) => ({ toDate: () => d, toMillis: () => d.getTime() }),
    now: () => ({ toDate: () => new Date(), toMillis: () => Date.now() }),
  },
  getFirestore: vi.fn(() => ({})),
}));

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
        const tx = {
          get: async (ref: any) => ref.get(),
          set: async (ref: any, val: any, opts?: any) => ref.set(val, opts),
          update: async (ref: any, val: any) => ref.set(val, { merge: true }),
        };
        return cb(tx);
      }),
      collection: vi.fn((colName: string) => {
        if (colName === "consultationRequests") {
          const createConsultQuery = () => {
            const q: any = {
              where: vi.fn(() => q),
              orderBy: vi.fn(() => q),
              limit: vi.fn(() => q),
              get: vi.fn(async () => {
                if (shouldFailFirestore) {
                  throw new Error("FIRESTORE_UNAVAILABLE: Connection failed");
                }
                return {
                  size: mockConsultations.length,
                  docs: mockConsultations.map((c, idx) => ({
                    id: c.id || `lead-${idx}`,
                    data: () => c,
                  })),
                };
              }),
            };
            return q;
          };
          return createConsultQuery();
        }
        if (colName === "settlements" || colName === "partnerSettlements") {
          const createSettleQuery = () => {
            const q: any = {
              where: vi.fn(() => q),
              orderBy: vi.fn(() => q),
              limit: vi.fn(() => q),
              startAfter: vi.fn(() => q),
              get: vi.fn(async () => {
                if (shouldFailFirestore) {
                  throw new Error("FIRESTORE_UNAVAILABLE");
                }
                return {
                  docs: mockSettlements.map((s) => ({
                    id: s.month || "2026-08",
                    data: () => s,
                  })),
                };
              }),
            };
            return q;
          };
          return createSettleQuery();
        }
        if (colName === "referralCodes") {
          return {
            doc: vi.fn((docId?: string) => ({
              get: vi.fn(async () => {
                if (shouldFailFirestore) {
                  throw new Error("FIRESTORE_UNAVAILABLE");
                }
                return {
                  exists: true,
                  data: () => ({
                    code: docId || "CODE-999",
                    partnerId: "partner-1",
                    branchId: "main",
                    enabled: true,
                  }),
                };
              }),
            })),
          };
        }
        return {
          doc: vi.fn((docId?: string) => ({
            get: vi.fn(async () => {
              if (shouldFailFirestore) {
                throw new Error("FIRESTORE_UNAVAILABLE");
              }
              return {
                exists: true,
                data: () => ({
                  settingValue: docId === "commission_tiers"
                    ? JSON.stringify([
                        { track: "contract", minCount: 0, perUnitKrw: 180000, label: "T1" },
                        { track: "referral", minCount: 0, perUnitKrw: 50000, label: "R1" },
                      ])
                    : "",
                }),
              };
            }),
            set: vi.fn(),
          })),
        };
      }),
    },
  };
});

import { getPartnerPortalSummary, getPartnerPortalInbox } from "./db/partnerPortal.js";
import { DEFAULT_COMMISSION } from "../shared/commissionDefaults.js";

describe("M43: getPartnerPortalSummary & getPartnerPortalInbox integrity", () => {
  beforeEach(() => {
    shouldFailFirestore = false;
    mockConsultations = [];
    mockSettlements = [];
  });

  it("1. DB 쿼리 실패 시 조작값 폴백을 반환하지 않고 즉시 throw", async () => {
    shouldFailFirestore = true;
    await expect(getPartnerPortalSummary("partner-1", "CODE-999")).rejects.toThrow("FIRESTORE_UNAVAILABLE");
    await expect(getPartnerPortalInbox("CODE-999")).rejects.toThrow("FIRESTORE_UNAVAILABLE");
  });

  it("2. 정상 조회 시 인위적 4배 방문자 곱셈 없이 실제 리드 수 반영", async () => {
    mockConsultations = [
      { name: "홍길동", phone: "01012345678", status: "contract", leadStage: "won", rewardStatus: "approved", rewardTrack: "contract" },
      { name: "김철수", phone: "01098765432", status: "consulting", leadStage: "consulting" },
    ];
    const summary = await getPartnerPortalSummary("partner-1", "CODE-999");
    expect(summary.stats.leads).toBe(2);
    expect(summary.stats.contracts).toBe(1);
    expect(summary.stats.commissionTotal).toBe(DEFAULT_COMMISSION.perUnitKrw); // 1건 * tiers 단가 (기본 180,000원)
    expect(summary.stats.visitors).toBe(2); // 인위적 Math.max(leads * 4, 12) 미적용
  });

  it("3. settlements 컬렉션이 비어있을 때 임의의 2026-08 정산 내역 조작값 없음", async () => {
    mockConsultations = [];
    mockSettlements = [];
    const summary = await getPartnerPortalSummary("partner-1", "CODE-999");
    expect(summary.monthlySettlements).toEqual([]);
  });
});
