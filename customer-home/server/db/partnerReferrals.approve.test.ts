import { describe, it, expect, vi, beforeEach } from "vitest";

const consultationStore = new Map<string, any>();
let lastTxUpdateArg: any = null;
const runTransactionSpy = vi.fn();

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
      runTransactionSpy();
      const tx = {
        get: async (ref: any) => ref.get(),
        set: vi.fn(),
        update: vi.fn((ref: any, data: any) => {
          lastTxUpdateArg = data;
          if (consultationStore.has(ref.id)) {
            consultationStore.set(ref.id, { ...consultationStore.get(ref.id), ...data });
          }
        }),
      };
      return cb(tx);
    }),
    collection: vi.fn((colName: string) => {
      if (colName === "referralCodes") {
        return {
          where: vi.fn(() => ({
            limit: vi.fn(() => ({
              get: vi.fn(async () => ({ empty: true })),
            })),
          })),
          doc: vi.fn(() => ({
            get: vi.fn(async () => ({ exists: false })),
            set: vi.fn(),
          })),
        };
      }
      if (colName === "consultationEvents") {
        return {
          add: vi.fn(async () => ({ id: "event-1" })),
        };
      }
      return {
        doc: vi.fn(() => ({
          get: vi.fn(async () => ({ exists: false })),
        })),
      };
    }),
  },
}));

vi.mock("./collections.js", () => ({
  consultationDoc: vi.fn((id: string) => ({
    id,
    get: vi.fn(async () => ({
      exists: consultationStore.has(id),
      data: () => consultationStore.get(id),
    })),
    update: vi.fn(async (data: any) => {
      if (consultationStore.has(id)) {
        consultationStore.set(id, { ...consultationStore.get(id), ...data });
      }
    }),
  })),
}));

vi.mock("./partnerSettings.js", () => ({
  getCommissionTiers: vi.fn().mockResolvedValue([
    { perUnitKrw: 50000, rate: 0.1 },
  ]),
}));

import { approveConsultationAsPartner } from "./partnerReferrals.js";

describe("partnerReferrals approval issuedReferralCode tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    consultationStore.clear();
    lastTxUpdateArg = null;
    runTransactionSpy.mockClear();
  });

  it("(a) preserves inbound referralCode and sets issuedReferralCode on approval", async () => {
    consultationStore.set("consult-pending", {
      partnerApprovalStatus: "pending",
      referralCode: "CWAAA111",
      name: "홍길동",
      branchId: "branch-1",
    });

    const res = await approveConsultationAsPartner("consult-pending");

    expect(runTransactionSpy).toHaveBeenCalledTimes(1);
    expect(lastTxUpdateArg).toBeDefined();
    expect("referralCode" in lastTxUpdateArg).toBe(false);
    expect(lastTxUpdateArg.issuedReferralCode).toMatch(/^CW[A-Z0-9]{6}$/);
    expect(lastTxUpdateArg.partnerApprovalStatus).toBe("approved");

    expect(res.success).toBe(true);
    expect(res.referralCode).toBe(lastTxUpdateArg.issuedReferralCode);
    expect(res.code).toBe(lastTxUpdateArg.issuedReferralCode);

    const storedDoc = consultationStore.get("consult-pending");
    expect(storedDoc?.referralCode).toBe("CWAAA111");
    expect(storedDoc?.issuedReferralCode).toBe(res.code);
    expect(storedDoc?.partnerApprovalStatus).toBe("approved");
  });

  it("(b) idempotent re-approval of already approved partner returns issuedReferralCode without tx", async () => {
    consultationStore.set("consult-approved", {
      partnerApprovalStatus: "approved",
      referralCode: "CWAAA111",
      issuedReferralCode: "CWBBB222",
      name: "이몽룡",
      branchId: "main",
    });

    const res = await approveConsultationAsPartner("consult-approved");

    expect(res.success).toBe(true);
    expect(res.referralCode).toBe("CWBBB222");
    expect(res.code).toBe("CWBBB222");
    expect(runTransactionSpy).not.toHaveBeenCalled();
  });

  it("(c) legacy approved partner document without issuedReferralCode returns referralCode", async () => {
    consultationStore.set("consult-legacy", {
      partnerApprovalStatus: "approved",
      referralCode: "CWBBB222",
      name: "성춘향",
      branchId: "main",
    });

    const res = await approveConsultationAsPartner("consult-legacy");

    expect(res.success).toBe(true);
    expect(res.referralCode).toBe("CWBBB222");
    expect(res.code).toBe("CWBBB222");
    expect(runTransactionSpy).not.toHaveBeenCalled();
  });
});
