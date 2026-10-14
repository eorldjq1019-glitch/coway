import { describe, it, expect } from "vitest";
import { isContractNoInputValid, isReasonValid, panelMode } from "./rewardPanelLogic";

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
});
