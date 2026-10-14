import { describe, it, expect } from "vitest";
import { isContractNoInputValid, isReasonValid, isTrackReasonValid, defaultApproveTrack, panelMode } from "./rewardPanelLogic";

describe("rewardPanelLogic", () => {
  describe("isContractNoInputValid", () => {
    it("validates alphanumeric lengths after normalization", () => {
      expect(isContractNoInputValid("ab-12 34/56")).toBe(true);
      expect(isContractNoInputValid("12345")).toBe(false);
      expect(isContractNoInputValid("ＡＢ１２３４５６")).toBe(true);
    });
  });

  describe("panelMode", () => {
    it("handles track null -> hidden", () => {
      expect(panelMode(null, "manager", "m1")).toBe("hidden");
      expect(panelMode({ track: null }, "manager", "m1")).toBe("hidden");
    });

    it("handles status null + eligibleStage false -> info", () => {
      expect(panelMode({ track: "contract", rewardStatus: null, eligibleStage: false }, "manager", "m1")).toBe("info");
    });

    it("handles status null + eligible -> requestForm", () => {
      expect(panelMode({ track: "contract", rewardStatus: null, eligibleStage: true }, "manager", "m1")).toBe("requestForm");
    });

    it("handles void + eligible -> requestForm", () => {
      expect(panelMode({ track: "referral", rewardStatus: "void", eligibleStage: true }, "manager", "m1")).toBe("requestForm");
    });

    it("handles requested + manager + 남이 신청 -> approveActions", () => {
      expect(
        panelMode(
          { track: "contract", rewardStatus: "requested", rewardRequestedBy: "agent1" },
          "manager",
          "mgr1"
        )
      ).toBe("approveActions");
    });

    it("handles requested + manager + 본인 신청 -> info", () => {
      expect(
        panelMode(
          { track: "contract", rewardStatus: "requested", rewardRequestedBy: "mgr1" },
          "manager",
          "mgr1"
        )
      ).toBe("info");
    });

    it("handles requested + president + 본인 신청 -> approveActions", () => {
      expect(
        panelMode(
          { track: "contract", rewardStatus: "requested", rewardRequestedBy: "pres1" },
          "president",
          "pres1"
        )
      ).toBe("approveActions");
    });

    it("handles requested + agent -> info", () => {
      expect(
        panelMode(
          { track: "contract", rewardStatus: "requested", rewardRequestedBy: "other" },
          "agent",
          "agent1"
        )
      ).toBe("info");
    });

    it("handles approved + manager -> cancelAction", () => {
      expect(
        panelMode(
          { track: "contract", rewardStatus: "approved" },
          "manager",
          "mgr1"
        )
      ).toBe("cancelAction");
    });

    it("handles approved + agent -> info", () => {
      expect(
        panelMode(
          { track: "contract", rewardStatus: "approved" },
          "agent",
          "agent1"
        )
      ).toBe("info");
    });

    it("handles paid -> info", () => {
      expect(
        panelMode(
          { track: "contract", rewardStatus: "paid" },
          "president",
          "pres1"
        )
      ).toBe("info");
    });
  });

  describe("isReasonValid", () => {
    it("checks trimmed length 2~200", () => {
      expect(isReasonValid(" a ")).toBe(false);
      expect(isReasonValid("취소 사유")).toBe(true);
    });
  });

  describe("isTrackReasonValid", () => {
    it("returns true for referral track regardless of reason", () => {
      expect(isTrackReasonValid("referral", "")).toBe(true);
      expect(isTrackReasonValid("referral", undefined)).toBe(true);
    });

    it("returns false for contract track when reason is missing or not a string", () => {
      expect(isTrackReasonValid("contract", "")).toBe(false);
      expect(isTrackReasonValid("contract", null)).toBe(false);
      expect(isTrackReasonValid("contract", undefined)).toBe(false);
    });

    it("returns false for contract track when trimmed length is under 5 characters", () => {
      expect(isTrackReasonValid("contract", "  abcd  ")).toBe(false);
      expect(isTrackReasonValid("contract", "1234")).toBe(false);
    });

    it("returns true for contract track when trimmed length is between 5 and 200 characters", () => {
      expect(isTrackReasonValid("contract", "12345")).toBe(true);
      expect(isTrackReasonValid("contract", "회원이 직접 계약 완료함")).toBe(true);
      expect(isTrackReasonValid("contract", "a".repeat(200))).toBe(true);
      expect(isTrackReasonValid("contract", "a".repeat(201))).toBe(false);
    });
  });

  describe("defaultApproveTrack", () => {
    it("returns contract when rewardTrackRequested is contract", () => {
      expect(defaultApproveTrack({ rewardTrackRequested: "contract" })).toBe("contract");
    });

    it("returns referral when rewardTrackRequested is referral or missing", () => {
      expect(defaultApproveTrack({ rewardTrackRequested: "referral" })).toBe("referral");
      expect(defaultApproveTrack({ rewardTrackRequested: null })).toBe("referral");
      expect(defaultApproveTrack(null)).toBe("referral");
    });
  });
});

