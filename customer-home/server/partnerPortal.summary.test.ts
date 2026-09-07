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
      collection: vi.fn((colName: string) => {
        if (colName === "consultationRequests") {
          return {
            where: vi.fn(() => ({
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
              limit: vi.fn(() => ({
                get: vi.fn(async () => {
                  if (shouldFailFirestore) {
                    throw new Error("FIRESTORE_UNAVAILABLE");
                  }
                  return {
                    size: mockConsultations.length,
                    docs: mockConsultations.map((c, idx) => ({
                      id: c.id || `lead-${idx}`,
                      data: () => c,
                    })),
                  };
                }),
              })),
            })),
          };
        }
        if (colName === "settlements") {
          return {
            limit: vi.fn(() => ({
              get: vi.fn(async () => {
                if (shouldFailFirestore) {
                  throw new Error("FIRESTORE_UNAVAILABLE");
                }
                return {
                  docs: mockSettlements.map((s) => ({
                    id: s.month,
                    data: () => s,
                  })),
                };
              }),
            })),
          };
        }
        return {
          doc: vi.fn((docId?: string) => ({
            get: vi.fn(async () => ({
              exists: true,
              data: () => ({
                settingValue: docId === "commission_tiers"
                  ? JSON.stringify([{ name: "Standard", rate: 0.1, minLeads: 0, perUnitKrw: 180000 }])
                  : "",
              }),
            })),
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
      { name: "홍길동", phone: "01012345678", status: "contract" },
      { name: "김철수", phone: "01098765432", status: "consulting" },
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
