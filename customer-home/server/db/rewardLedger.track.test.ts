import { describe, it, expect } from "vitest";
import { deriveRewardTrack } from "./rewardLedger.js";

describe("deriveRewardTrack - 계약/소개 자동 판정", () => {
  it("웹 신청(코드만) → contract", () => {
    expect(deriveRewardTrack({ referralCode: "CW1001" })).toBe("contract");
    expect(deriveRewardTrack({ referralCode: "CW1001", referralTrack: undefined })).toBe("contract");
    expect(deriveRewardTrack({ referralCode: "CW1001", referralTrack: null })).toBe("contract");
    expect(deriveRewardTrack({ referralCode: "CW1001", referralTrack: "contract" })).toBe("contract");
  });

  it("수기 소개(referralTrack 'referral') → referral", () => {
    expect(deriveRewardTrack({ referralCode: "CW1001", referralTrack: "referral" })).toBe("referral");
  });

  it("지원서 문서 → null", () => {
    expect(deriveRewardTrack({ referralCode: "CW1001", partnerApprovalStatus: "approved" })).toBeNull();
    expect(deriveRewardTrack({ referralCode: "CW1001", issuedReferralCode: "CW1001" })).toBeNull();
    expect(deriveRewardTrack({ referralCode: "CW1001", source: "partner" })).toBeNull();
  });

  it("코드 없음 → null", () => {
    expect(deriveRewardTrack(null)).toBeNull();
    expect(deriveRewardTrack(undefined)).toBeNull();
    expect(deriveRewardTrack({})).toBeNull();
    expect(deriveRewardTrack({ referralCode: "" })).toBeNull();
    expect(deriveRewardTrack({ referralCode: null })).toBeNull();
  });
});
