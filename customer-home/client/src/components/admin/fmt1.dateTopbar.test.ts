import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fmtKst } from "../../lib/adminDate";

describe("PL-FMT1: date formatting and topbar select height", () => {
  it("(a) owns tsx 4 files should not have dateStyle: \"short\"", () => {
    const files = [
      path.resolve(__dirname, "../../pages/AdminPartnerAnalytics.tsx"),
      path.resolve(__dirname, "./partner-referrals/PerformanceUsageList.tsx"),
      path.resolve(__dirname, "./partner-referrals/PerformanceRow.tsx"),
      path.resolve(__dirname, "./RewardAdjustmentsPanel.tsx"),
    ];

    for (const f of files) {
      const content = fs.readFileSync(f, "utf-8");
      expect(content).not.toMatch(/dateStyle:\s*"short"/);
    }
  });

  it("(b) fmtKst with dateStyle: \"medium\" contains \"2026\" and does not start with \"26.\"", () => {
    const res = fmtKst("2026-08-22T17:14:00Z", { dateStyle: "medium", timeStyle: "short" });
    expect(res).toContain("2026");
    expect(res.startsWith("26.")).toBe(false);
  });

  it("(c) AgentStatusBar.css and AdminBranchSelector.css select elements have min-height not equal to 40px", () => {
    const agentCss = fs.readFileSync(path.resolve(__dirname, "./AgentStatusBar.css"), "utf-8");
    const branchCss = fs.readFileSync(path.resolve(__dirname, "./AdminBranchSelector.css"), "utf-8");

    // AgentStatusBar.css .agent-status-select min-height
    const agentMatch = agentCss.match(/\.agent-status-select\s*\{[^}]*min-height:\s*([^;]+);/);
    expect(agentMatch).not.toBeNull();
    expect(agentMatch?.[1].trim()).not.toBe("40px");

    // AdminBranchSelector.css .admin-branch-select min-height
    const branchMatch = branchCss.match(/\.admin-branch-select\s*\{[^}]*min-height:\s*([^;]+);/);
    expect(branchMatch).not.toBeNull();
    expect(branchMatch?.[1].trim()).not.toBe("40px");
  });
});
