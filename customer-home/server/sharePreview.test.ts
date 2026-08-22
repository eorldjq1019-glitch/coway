import { describe, expect, it } from "vitest";
import { buildSharedPlanHead, injectSharedPlanHead } from "./sharePreview";

describe("shared plan preview head", () => {
  it("includes Korean brand and selected-plan details for social crawlers", () => {
    const head = buildSharedPlanHead({
      productIds: ["air-purifier", "water-purifier"],
      term: "5년",
      monthlyTotal: 43800,
      brandMessage: "문턱 너머의 하루",
    }, "share12345");

    expect(head).toContain("og:title");
    expect(head).toContain("공기청정기 · 정수기 · 5년 · 월 43,800원~");
    expect(head).toContain("우리집 렌탈 가이드");
  });

  it("replaces the generic title and description in the SPA template", () => {
    const page = injectSharedPlanHead("<head><meta name=\"description\" content=\"기본\" /><title>기본</title></head>", "<title>추천</title>");
    expect(page).toContain("<title>추천</title>");
    expect(page).not.toContain("기본");
  });
});
