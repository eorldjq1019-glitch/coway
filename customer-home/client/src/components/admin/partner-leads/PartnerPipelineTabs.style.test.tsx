// @vitest-environment jsdom
import React from "react";
import fs from "fs";
import path from "path";
import { render, screen, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { PartnerPipelineTabs, type PartnerStageCounts } from "./PartnerPipelineTabs";

describe("PartnerPipelineTabs.style tests (PL-TAB1)", () => {
  afterEach(() => {
    cleanup();
  });

  const dummyCounts: PartnerStageCounts = {
    all: 10,
    new: 7,
    approved: 2,
    rejected: 1,
  };

  it("(a) 렌더한 탭 4개 모두 class 에 partner-pipeline-tab 이 있고, activeTab='approved' 일 때 그 탭만 is-active 가 있다", () => {
    render(
      <PartnerPipelineTabs
        activeTab="approved"
        onTabChange={vi.fn()}
        counts={dummyCounts}
      />
    );

    const tabs = screen.getAllByRole("tab");
    expect(tabs).toHaveLength(4);

    for (const tab of tabs) {
      expect(tab.className).toContain("partner-pipeline-tab");
    }

    const activeTabs = tabs.filter((t) => t.classList.contains("is-active"));
    expect(activeTabs).toHaveLength(1);
    expect(activeTabs[0].getAttribute("aria-selected")).toBe("true");
  });

  it("(b) adminFixes.css 에 .partner-pipeline-tab {, .partner-pipeline-tab.is-active, .partner-pipeline-tab .partner-tab-count { 세 문자열이 있다", () => {
    const cssPath = path.resolve(__dirname, "../adminFixes.css");
    const cssContent = fs.readFileSync(cssPath, "utf8");

    expect(cssContent).toContain(".partner-pipeline-tab {");
    expect(cssContent).toContain(".partner-pipeline-tab.is-active");
    expect(cssContent).toContain(".partner-pipeline-tab .partner-tab-count {");
  });

  it("(c) 개수 span(.partner-tab-count) 글자가 괄호 없이 '10', hasMore=true 면 '10+'", () => {
    const { unmount } = render(
      <PartnerPipelineTabs
        activeTab="all"
        onTabChange={vi.fn()}
        counts={dummyCounts}
        hasMore={false}
      />
    );

    expect(screen.getByText("10")).toBeDefined();
    expect(screen.getByText("7")).toBeDefined();
    expect(screen.getByText("2")).toBeDefined();
    expect(screen.getByText("1")).toBeDefined();

    unmount();

    render(
      <PartnerPipelineTabs
        activeTab="all"
        onTabChange={vi.fn()}
        counts={dummyCounts}
        hasMore={true}
      />
    );

    expect(screen.getByText("10+")).toBeDefined();
    expect(screen.getByText("7+")).toBeDefined();
    expect(screen.getByText("2+")).toBeDefined();
    expect(screen.getByText("1+")).toBeDefined();
  });
});
