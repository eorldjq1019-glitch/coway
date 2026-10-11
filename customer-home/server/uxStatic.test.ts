import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("FX-UX2 Admin UX Static Integrity Verification", () => {
  const rootDir = path.resolve(__dirname, "..");

  it("NotificationBell.tsx contains no #071f18 or rgba(4, 21, 15", () => {
    const file = path.join(rootDir, "client/src/components/admin/NotificationBell.tsx");
    const content = fs.readFileSync(file, "utf-8");
    expect(content).not.toContain("#071f18");
    expect(content).not.toContain("rgba(4, 21, 15");
  });

  it("AdminPricingRules.tsx contains no hardcoded #111, #fff, or bg-white", () => {
    const file = path.join(rootDir, "client/src/pages/AdminPricingRules.tsx");
    const content = fs.readFileSync(file, "utf-8");
    expect(content).not.toContain('"#111"');
    expect(content).not.toContain('"#fff"');
    expect(content).not.toContain("bg-white");
  });

  it("AdminKanbanCRM.tsx contains no #2b3f39 or rgba(7, 31, 24", () => {
    const file = path.join(rootDir, "client/src/components/admin/AdminKanbanCRM.tsx");
    const content = fs.readFileSync(file, "utf-8");
    expect(content).not.toContain("#2b3f39");
    expect(content).not.toContain("rgba(7, 31, 24");
    expect(content).not.toContain("rgb(43, 63, 57)");
  });

  it("AdminAuth.tsx contains no raw INSUFFICIENT PERMISSIONS string literal", () => {
    const file = path.join(rootDir, "client/src/pages/AdminAuth.tsx");
    const content = fs.readFileSync(file, "utf-8");
    expect(content).not.toContain("INSUFFICIENT PERMISSIONS");
  });

  it("LinkQrGenerator.tsx contains no raw UTM Tracking string literal", () => {
    const file = path.join(rootDir, "client/src/components/admin/LinkQrGenerator.tsx");
    const content = fs.readFileSync(file, "utf-8");
    expect(content).not.toContain("UTM Tracking");
  });

  it("button.tsx outline variant does not contain hardcoded hover:text-[#2a201a] without var fallback", () => {
    const file = path.join(rootDir, "client/src/components/ui/button.tsx");
    const content = fs.readFileSync(file, "utf-8");
    expect(content).not.toMatch(/hover:text-\[#2a201a\](?!.*var\()/);
  });

  it("AdminPartnerCampaigns.css contains flex-wrap: wrap for toolbar and action items", () => {
    const file = path.join(rootDir, "client/src/pages/AdminPartnerCampaigns.css");
    const content = fs.readFileSync(file, "utf-8");
    expect(content).toContain("flex-wrap: wrap;");
  });

  it("AdminPartnerCampaigns.css .partner-campaigns-page contains minmax(0, 1fr)", () => {
    const file = path.join(rootDir, "client/src/pages/AdminPartnerCampaigns.css");
    const content = fs.readFileSync(file, "utf-8");
    expect(content).toMatch(/\.partner-campaigns-page\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  });

  it("AdminProductList.tsx imports and uses categoryLabel", () => {
    const file = path.join(rootDir, "client/src/components/admin/AdminProductList.tsx");
    const content = fs.readFileSync(file, "utf-8");
    expect(content).toContain("categoryLabel(");
  });

  it("Admin TSX files in owns have 0 fill colors as text", () => {
    const ownsTsxFiles = [
      "client/src/components/admin/AdminKanbanCRM.tsx",
      "client/src/components/admin/AdminReferralSettlementCard.tsx",
      "client/src/pages/AdminVisitorAnalytics.tsx",
      "client/src/components/admin/NotificationBell.tsx",
      "client/src/components/admin/AdminUserPurgeRow.tsx",
      "client/src/components/admin/AdminProductList.tsx",
      "client/src/components/admin/AdminCustomerTable.tsx",
      "client/src/components/admin/AdminBentoKpiGrid.tsx",
      "client/src/pages/adminPartner/MessageJobCard.tsx",
      "client/src/pages/AdminUserApproval.tsx",
      "client/src/pages/AdminReferralPerformance.tsx",
      "client/src/pages/AdminOperationsMonitor.tsx",
    ];
    for (const rel of ownsTsxFiles) {
      const full = path.join(rootDir, rel);
      if (fs.existsSync(full)) {
        const text = fs.readFileSync(full, "utf-8");
        expect(text).not.toMatch(/(?<![a-zA-Z-])color:\s*["']var\(--admin-(accent|success|danger|warning)\)["']/);
      }
    }
  });
});
