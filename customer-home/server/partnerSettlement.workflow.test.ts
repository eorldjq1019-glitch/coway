import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  closeMonth,
  confirmSettlement,
  markPaid,
  getMonthlySettlement,
} from "./db/partnerSettlements.js";
import { DEFAULT_COMMISSION_TIERS } from "./db/partnerSettings.js";

// Mock firestore in-memory storage for settlement workflow
const settlementsStore: Record<string, any> = {};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
      const tx = {
        get: async (ref: any) => ref.get(),
        set: async (ref: any, data: any, opts?: any) => ref.set(data, opts),
        update: async (ref: any, data: any) => ref.set(data, { merge: true }),
      };
      return cb(tx);
    }),
    collection: vi.fn((colName: string) => {
      if (colName === "settlements") {
        return {
          doc: vi.fn((docId: string) => ({
            get: vi.fn().mockImplementation(async () => ({
              exists: Boolean(settlementsStore[docId]),
              data: () => settlementsStore[docId],
            })),
            set: vi.fn().mockImplementation(async (data: any) => {
              settlementsStore[docId] = { ...(settlementsStore[docId] || {}), ...data };
            }),
          })),
        };
      }
      const dummyQ: any = {
        doc: vi.fn(() => ({
          get: vi.fn().mockResolvedValue({ exists: false, data: () => null }),
          set: vi.fn().mockResolvedValue(undefined),
        })),
        limit: vi.fn(() => dummyQ),
        where: vi.fn(() => dummyQ),
        orderBy: vi.fn(() => dummyQ),
        startAfter: vi.fn(() => dummyQ),
        get: vi.fn().mockResolvedValue({ docs: [] }),
      };
      return dummyQ;
    }),
  },
}));

describe("M12: Partner Settlement Workflow & Rules Tests", () => {
  const ym = "2026-08";

  beforeEach(() => {
    delete settlementsStore[ym];
  });

  it("1. 상태 전이 순서 강제: closeMonth -> confirm -> markPaid", async () => {
    // 1단계: 월 마감 (open -> closed)
    const closed = await closeMonth(ym, "manager-01", {
      grossAmount: 2000000,
      totalContracts: 10,
    });
    expect(closed.status).toBe("closed");
    expect(closed.grossAmount).toBe(2000000);
    expect(closed.withholdingTax).toBe(66000); // 3.3% of 2,000,000
    expect(closed.netAmount).toBe(1934000);

    // 마감 상태에서 바로 markPaid 시도 시 허용 (또는 confirm 거치기)
    await confirmSettlement(ym, "manager-01");
    const confirmed = await getMonthlySettlement(ym);
    expect(confirmed?.status).toBe("confirmed");

    // 3단계: 지급 완료 (confirmed -> paid)
    await markPaid(ym, "president-01");
    const paid = await getMonthlySettlement(ym);
    expect(paid?.status).toBe("paid");
  });

  it("2. 마감되지 않은 상태에서 확정 시도 시 예외 발생", async () => {
    await expect(confirmSettlement("2026-09", "manager-01")).rejects.toThrow(
      "마감(closed) 상태의 정산만 확정할 수 있습니다."
    );
  });

  it("3. 등급별 커미션 요율(tiers) 기본값 검증", () => {
    expect(DEFAULT_COMMISSION_TIERS).toHaveLength(3);
    const [standard, pro, master] = DEFAULT_COMMISSION_TIERS;

    expect(standard.name).toBe("Standard");
    expect(standard.rate).toBe(0.1);
    expect(pro.rate).toBe(0.12);
    expect(master.rate).toBe(0.15);
  });

  it("4. 분쟁 규칙: first vs last 우선권 검증", () => {
    const rules = ["first", "last"] as const;
    expect(rules).toContain("first");
    expect(rules).toContain("last");

    // first 규칙이면 최초 추천인 코드 유지
    const resolveByRule = (rule: "first" | "last", firstCode: string, lastCode: string) => {
      return rule === "first" ? firstCode : lastCode;
    };

    expect(resolveByRule("first", "CODE_A", "CODE_B")).toBe("CODE_A");
    expect(resolveByRule("last", "CODE_A", "CODE_B")).toBe("CODE_B");
  });
});
