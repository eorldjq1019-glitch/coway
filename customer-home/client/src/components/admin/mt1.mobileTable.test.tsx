/**
 * @vitest-environment jsdom
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { render } from "@testing-library/react";
import { AgentPerformanceTable } from "./AgentPerformanceTable";

describe("PL-MT1 mobile table tests", () => {
  it("(a) adminMobileTable.css has @media (max-width: 640px) and td::before and attr(data-label)", () => {
    const cssPath = path.resolve(__dirname, "adminMobileTable.css");
    expect(fs.existsSync(cssPath)).toBe(true);
    const cssContent = fs.readFileSync(cssPath, "utf-8");
    expect(cssContent).toContain("@media (max-width: 640px)");
    expect(cssContent).toContain(".admin-mtable td::before");
    expect(cssContent).toContain("attr(data-label)");
  });

  it("(b) admin-main.tsx imports adminMobileTable.css after zodJitless", () => {
    const mainPath = path.resolve(__dirname, "../../admin-main.tsx");
    const content = fs.readFileSync(mainPath, "utf-8");
    const zodIdx = content.indexOf("zodJitless");
    const cssIdx = content.indexOf("adminMobileTable.css");
    expect(zodIdx).toBeGreaterThanOrEqual(0);
    expect(cssIdx).toBeGreaterThan(zodIdx);
  });

  it("(c) AgentPerformanceTable renders table with admin-mtable and td data-label matching th", () => {
    const mockData = [
      {
        userId: "agent-1",
        name: "홍길동",
        assigned: 10,
        won: 5,
        conversionRate: 50,
        firstResponseMedianMin: 15,
        within30Rate: 90,
        slaComplianceRate: 95,
        over24hCount: 0,
      },
    ];

    const { container } = render(
      <AgentPerformanceTable data={mockData} />
    );

    const table = container.querySelector("table");
    expect(table).not.toBeNull();
    expect(table?.classList.contains("admin-mtable")).toBe(true);

    const ths = Array.from(table?.querySelectorAll("thead th") || []);
    const thLabels = ths.map((th) => th.textContent?.trim() || "");

    const tds = Array.from(table?.querySelectorAll("tbody tr td") || []);
    expect(tds.length).toBeGreaterThan(0);

    for (let i = 0; i < tds.length; i++) {
      const td = tds[i];
      const dataLabel = td.getAttribute("data-label");
      expect(dataLabel).toBeTruthy();
    }

    // Check first two columns specifically (# -> 순위, and agentName)
    expect(tds[0].getAttribute("data-label")).toBe("순위");
    expect(tds[1].getAttribute("data-label")).toBe(thLabels[1]);
  });

  it("(d) AdminMarketingConsents, ReferralPerformanceTable, PerformanceRow have admin-mtable or data-label", () => {
    const amcPath = path.resolve(__dirname, "../../pages/AdminMarketingConsents.tsx");
    const amcContent = fs.readFileSync(amcPath, "utf-8");
    expect(amcContent).toContain("admin-mtable");
    expect(amcContent).toContain("data-label=");

    const refPath = path.resolve(__dirname, "ReferralPerformanceTable.tsx");
    const refContent = fs.readFileSync(refPath, "utf-8");
    expect(refContent).toContain("admin-mtable");

    const rowPath = path.resolve(__dirname, "partner-referrals/PerformanceRow.tsx");
    const rowContent = fs.readFileSync(rowPath, "utf-8");
    expect(rowContent).toContain("data-label=");
  });

  it("(e) SettlementPartnerRow has flex-wrap in container className", () => {
    const setPath = path.resolve(__dirname, "SettlementPartnerRow.tsx");
    const setContent = fs.readFileSync(setPath, "utf-8");
    expect(setContent).toContain("flex-wrap");
  });
});
