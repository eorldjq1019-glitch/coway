import { describe, it, expect, vi, beforeEach } from "vitest";
import { encryptLeadField } from "./leadCrypto.js";

let mockConsultDoc: any = null;
let mockReferralDoc: any = null;
let txSetCall: any = null;

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
      const tx = {
        get: async (ref: any) => ref.get(),
        set: async (ref: any, data: any) => {
          txSetCall = data;
          mockReferralDoc = { exists: true, data: () => data };
        },
        update: vi.fn(),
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
            set: vi.fn(async (d: any) => { txSetCall = d; }),
          })),
        };
      }
      if (colName === "consultationEvents") {
        return {
          add: vi.fn().mockResolvedValue({ id: "evt-1" }),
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
  consultationDoc: vi.fn(() => ({
    get: vi.fn(async () => mockConsultDoc),
    update: vi.fn(),
  })),
}));

vi.mock("./partnerSettings.js", () => ({
  getCommissionTiers: vi.fn().mockResolvedValue([
    { perUnitKrw: 50000, rate: 0.1 },
  ]),
}));

import { approveConsultationAsPartner } from "./partnerReferrals.js";

describe("partnerReferrals approval masking tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockConsultDoc = null;
    mockReferralDoc = null;
    txSetCall = null;
  });

  it("decrypts encrypted lead name and writes masked ownerName to referralCodes", async () => {
    const encryptedName = encryptLeadField("홍길동");
    mockConsultDoc = {
      exists: true,
      data: () => ({
        name: encryptedName,
        phone: encryptLeadField("010-1234-5678"),
        branchId: "branch-a",
        partnerApprovalStatus: "pending",
      }),
    };

    const res = await approveConsultationAsPartner("consult-1");

    expect(res.success).toBe(true);
    expect(res.partnerName).toBe("홍길동");

    expect(txSetCall).toBeDefined();
    expect(txSetCall.ownerName).toBe("홍길동");
    expect(txSetCall.label).toBe("홍길동");
    expect(txSetCall.partnerName).toBe("홍길동");
  });

  it("masks legacy plaintext lead name correctly", async () => {
    mockConsultDoc = {
      exists: true,
      data: () => ({
        name: "남궁민수",
        phone: "010-9999-8888",
        branchId: "branch-b",
        partnerApprovalStatus: "pending",
      }),
    };

    const res = await approveConsultationAsPartner("consult-2");

    expect(res.success).toBe(true);
    expect(res.partnerName).toBe("남궁민수");
    expect(txSetCall.ownerName).toBe("남궁민수");
    expect(txSetCall.partnerName).toBe("남궁민수");
  });
});
