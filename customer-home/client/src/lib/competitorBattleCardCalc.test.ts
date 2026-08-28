import { describe, it, expect } from "vitest";
import { buildCompetitorShareText } from "./competitorBattleCardCalc";

describe("buildCompetitorShareText", () => {
  it("formats share text with provided customer name", () => {
    const text = buildCompetitorShareText("홍길동");
    expect(text).toContain("홍길동님");
    expect(text).toContain("100도 끓는 물");
  });

  it("defaults customer name to '고객' when omitted", () => {
    const text = buildCompetitorShareText();
    expect(text).toContain("고객님");
  });
});
