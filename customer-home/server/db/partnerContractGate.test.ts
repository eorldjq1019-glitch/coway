import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("./featureFlags.js", () => ({
  listFeatureFlags: vi.fn(),
}));

vi.mock("./partnerContract.js", () => ({
  getPartnerContract: vi.fn(),
}));

vi.mock("../_core/monitoring.js", () => ({
  captureServerError: vi.fn(),
}));

vi.mock("../_core/firestore.js", () => {
  const mockCollection = {
    where: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    get: vi.fn(),
    doc: vi.fn(),
  };
  return {
    firestore: {
      collection: vi.fn(() => mockCollection),
    },
  };
});

import { listFeatureFlags } from "./featureFlags.js";
import { getPartnerContract } from "./partnerContract.js";
import { captureServerError } from "../_core/monitoring.js";
import { isReferralLockedByContract, isLinkLockFlagOn } from "./partnerContractGate.js";
import { validateReferralCode } from "./referrals.js";
import { firestore } from "../_core/firestore.js";

describe("partnerContractGate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("(a) 플래그 꺼짐 → false, getPartnerContract 호출 0회", async () => {
    vi.mocked(listFeatureFlags).mockResolvedValue([
      { key: "partner_link_requires_contract", isEnabled: false } as any,
    ]);
    const res = await isReferralLockedByContract({ partnerId: "CID_1" });
    expect(res).toBe(false);
    expect(getPartnerContract).toHaveBeenCalledTimes(0);
    expect(captureServerError).toHaveBeenCalledTimes(0);
  });

  it("(b) 플래그 읽기가 던짐 → false (+ captureServerError 1회)", async () => {
    const error = new Error("DB connection error");
    vi.mocked(listFeatureFlags).mockRejectedValue(error);
    const res = await isReferralLockedByContract({ partnerId: "CID_1" });
    expect(res).toBe(false);
    expect(captureServerError).toHaveBeenCalledWith(error, expect.objectContaining({ stage: "partnerContractGate.featureFlag" }));
    expect(getPartnerContract).toHaveBeenCalledTimes(0);
  });

  it("(c) 켜짐 + 계약 signed → false", async () => {
    vi.mocked(listFeatureFlags).mockResolvedValue([
      { key: "partner_link_requires_contract", isEnabled: true } as any,
    ]);
    vi.mocked(getPartnerContract).mockResolvedValue({ status: "signed" } as any);
    const res = await isReferralLockedByContract({ partnerId: "CID_1" });
    expect(res).toBe(false);
    expect(getPartnerContract).toHaveBeenCalledWith("CID_1");
  });

  it("(d) 켜짐 + sent·none·declined·expired 각각 → true", async () => {
    vi.mocked(listFeatureFlags).mockResolvedValue([
      { key: "partner_link_requires_contract", isEnabled: true } as any,
    ]);
    for (const st of ["sent", "none", "declined", "expired"] as const) {
      vi.mocked(getPartnerContract).mockResolvedValue({ status: st } as any);
      const res = await isReferralLockedByContract({ partnerId: "CID_1" });
      expect(res).toBe(true);
    }
  });

  it("(e) 켜짐 + 소유자 없음(referralCodeOwner null) → true", async () => {
    vi.mocked(listFeatureFlags).mockResolvedValue([
      { key: "partner_link_requires_contract", isEnabled: true } as any,
    ]);
    const res = await isReferralLockedByContract({});
    expect(res).toBe(true);
    expect(getPartnerContract).toHaveBeenCalledTimes(0);
  });

  it("(f) 켜짐 + getPartnerContract 가 던짐 → true (잠금 쪽으로) + captureServerError", async () => {
    vi.mocked(listFeatureFlags).mockResolvedValue([
      { key: "partner_link_requires_contract", isEnabled: true } as any,
    ]);
    const error = new Error("contract lookup fail");
    vi.mocked(getPartnerContract).mockRejectedValue(error);
    const res = await isReferralLockedByContract({ partnerId: "CID_1" });
    expect(res).toBe(true);
    expect(captureServerError).toHaveBeenCalledWith(error, expect.objectContaining({ stage: "partnerContractGate.getPartnerContract" }));
  });
});

describe("validateReferralCode integration with partnerContractGate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("플래그 켜짐 + 미서명 → { valid: false } (code 쿼리 및 docId 쿼리 모두)", async () => {
    vi.mocked(listFeatureFlags).mockResolvedValue([
      { key: "partner_link_requires_contract", isEnabled: true } as any,
    ]);
    vi.mocked(getPartnerContract).mockResolvedValue({ status: "none" } as any);

    const mockCollection = (firestore.collection as any)("referralCodes");
    mockCollection.get.mockResolvedValueOnce({
      empty: false,
      docs: [
        {
          id: "REF01",
          data: () => ({ code: "REF01", enabled: true, partnerId: "CID_1", ownerName: "홍길동" }),
        },
      ],
    });

    const res = await validateReferralCode("REF01");
    expect(res).toEqual({ valid: false });
  });

  it("플래그 꺼짐 또는 서명 완료 → 기존과 같은 반환 { valid: true, code: ... }", async () => {
    vi.mocked(listFeatureFlags).mockResolvedValue([
      { key: "partner_link_requires_contract", isEnabled: false } as any,
    ]);

    const mockCollection = (firestore.collection as any)("referralCodes");
    mockCollection.get.mockResolvedValueOnce({
      empty: false,
      docs: [
        {
          id: "REF01",
          data: () => ({ code: "REF01", enabled: true, partnerId: "CID_1", ownerName: "홍길동", branchId: "B1" }),
        },
      ],
    });

    const res = await validateReferralCode("REF01");
    expect(res).toEqual({
      valid: true,
      code: "REF01",
      ownerName: "홍길동",
      branchId: "B1",
    });
  });
});
