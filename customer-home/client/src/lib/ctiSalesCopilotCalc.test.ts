import { describe, it, expect } from "vitest";
import { getObjectionScript, OBJECTION_SCRIPTS } from "./ctiSalesCopilotCalc";

describe("ctiSalesCopilotCalc", () => {
  it("returns correct objection script for price tab", () => {
    const script = getObjectionScript("price");
    expect(script.title).toBe("가격 부담 / 비싸다");
    expect(script.script).toContain("하루 약 500원대");
  });

  it("returns valid scripts for all objection tabs", () => {
    const tabs = ["price", "term", "family", "care"] as const;
    tabs.forEach((tab) => {
      const script = getObjectionScript(tab);
      expect(script).toBeDefined();
      expect(script.title.length).toBeGreaterThan(0);
      expect(script.script.length).toBeGreaterThan(0);
      expect(script.point.length).toBeGreaterThan(0);
    });
  });
});
