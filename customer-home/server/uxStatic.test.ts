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

  it("PromoLinkForm and PromoLinkGenerator contain no raw standalone English labels", () => {
    const formFile = path.join(rootDir, "client/src/components/admin/PromoLinkForm.tsx");
    const formContent = fs.readFileSync(formFile, "utf-8");
    expect(formContent).not.toMatch(/>\s*Slug\s*</);
    expect(formContent).not.toMatch(/>\s*utm_source\s*</);
    expect(formContent).not.toMatch(/>\s*utm_medium\s*</);
    expect(formContent).not.toMatch(/>\s*utm_campaign\s*</);

    const genFile = path.join(rootDir, "client/src/components/admin/PromoLinkGenerator.tsx");
    const genContent = fs.readFileSync(genFile, "utf-8");
    expect(genContent).not.toMatch(/>\s*Slug\s*</);
    expect(genContent).not.toMatch(/>\s*utm_source\s*</);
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

  it("Admin TSX files have 0 fill colors as text", () => {
    const { checkAdminColorTokens } = require("../scripts/check-admin-color-tokens.mjs");
    const result = checkAdminColorTokens(rootDir);
    const fillViolations = (result.violations || []).filter((v: any) => v.rule === "fill-color-as-text");
    expect(fillViolations).toEqual([]);
  });

  it("AdminInbox.tsx contains 0 occurrences of {lead.leadStage ||", () => {
    const file = path.join(rootDir, "client/src/pages/AdminInbox.tsx");
    const content = fs.readFileSync(file, "utf-8");
    expect(content).not.toContain("{lead.leadStage ||");
  });

  it("AdminAuditLogs.tsx uses auditActionLabel(", () => {
    const file = path.join(rootDir, "client/src/pages/AdminAuditLogs.tsx");
    const content = fs.readFileSync(file, "utf-8");
    expect(content).toContain("auditActionLabel(");
  });

  it("AdminTagManager.tsx is removed (NAV1 /tags redirect)", () => {
    const file = path.join(rootDir, "client/src/pages/AdminTagManager.tsx");
    expect(fs.existsSync(file)).toBe(false);
  });

  it("AdminShell.css contains --foreground: var(--admin-text-main) in both theme blocks (2 times)", () => {
    const file = path.join(rootDir, "client/src/pages/AdminShell.css");
    const content = fs.readFileSync(file, "utf-8");
    const matches = content.match(/--foreground:\s*var\(--admin-text-main\)/g) || [];
    expect(matches.length).toBe(2);
    expect(content).not.toContain(".admin-shell-green");
  });

  it("AdminButtons.css contains 0 occurrences of color: #ffffff", () => {
    const file = path.join(rootDir, "client/src/pages/AdminButtons.css");
    const content = fs.readFileSync(file, "utf-8");
    expect(content).not.toContain("color: #ffffff");
  });

  it("AdminTagManager.css is removed (NAV1 /tags redirect)", () => {
    const file = path.join(rootDir, "client/src/pages/AdminTagManager.css");
    expect(fs.existsSync(file)).toBe(false);
  });

  it("AdminDashboardLiveFeed.tsx contains 0 occurrences of label: req.leadStage", () => {
    const file = path.join(rootDir, "client/src/components/admin/AdminDashboardLiveFeed.tsx");
    const content = fs.readFileSync(file, "utf-8");
    expect(content).not.toContain("label: req.leadStage");
  });

  it("AdminProductList.tsx contains data-user-content for product identifier display", () => {
    const file = path.join(rootDir, "client/src/components/admin/AdminProductList.tsx");
    const content = fs.readFileSync(file, "utf-8");
    expect(content).toContain("data-user-content");
  });

  it("AdminReferralSettlementCard.tsx contains overflowX for table container", () => {
    const file = path.join(rootDir, "client/src/components/admin/AdminReferralSettlementCard.tsx");
    const content = fs.readFileSync(file, "utf-8");
    expect(content).toContain("overflowX");
  });

  it("LinkQrGenerator.tsx contains anywhere for link wrap", () => {
    const file = path.join(rootDir, "client/src/components/admin/LinkQrGenerator.tsx");
    const content = fs.readFileSync(file, "utf-8");
    expect(content).toContain("anywhere");
  });

  it("AdminYearMonthArchiveBar.css contains .month-tab.active .count-pill rule", () => {
    const file = path.join(rootDir, "client/src/components/admin/AdminYearMonthArchiveBar.css");
    const content = fs.readFileSync(file, "utf-8");
    expect(content).toContain(".month-tab.active .count-pill");
  });

  it("AdminUserApproval.css .admin-user-actions contains max-width: 100% and no flex-shrink: 0", () => {
    const file = path.join(rootDir, "client/src/pages/AdminUserApproval.css");
    const content = fs.readFileSync(file, "utf-8");
    const actionRuleMatch = content.match(/\.admin-user-actions\s*\{[^}]*\}/);
    expect(actionRuleMatch).not.toBeNull();
    const actionRule = actionRuleMatch ? actionRuleMatch[0] : "";
    expect(actionRule).toContain("max-width: 100%");
    expect(actionRule).not.toContain("flex-shrink: 0");
  });

  it("AdminSystem.tsx does not contain '연동 키 관리 안내'", () => {
    const file = path.join(rootDir, "client/src/pages/AdminSystem.tsx");
    const content = fs.readFileSync(file, "utf-8");
    expect(content).not.toContain("연동 키 관리 안내");
  });

  it("AdminUserApproval.css contains .admin-user-meta with flex-wrap: wrap", () => {
    const file = path.join(rootDir, "client/src/pages/AdminUserApproval.css");
    const content = fs.readFileSync(file, "utf-8");
    expect(content).toContain(".admin-user-meta");
    expect(content).toContain("flex-wrap: wrap");
  });

  it("Developer console panels have equal counts of type='password' and autoComplete='new-password'", () => {
    const panels = [
      "client/src/components/admin/AdminAligoPanel.tsx",
      "client/src/components/admin/AdminApiKeyPanel.tsx",
      "client/src/components/admin/AdminSmsIntegrationPanel.tsx",
    ];
    for (const relPath of panels) {
      const content = fs.readFileSync(path.join(rootDir, relPath), "utf-8");
      const passwordMatches = content.match(/type=["']password["']/g) || [];
      const autoMatches = content.match(/autoComplete=["']new-password["']/g) || [];
      expect(passwordMatches.length).toBeGreaterThan(0);
      expect(passwordMatches.length).toBe(autoMatches.length);
    }
  });

  it("AdminCustomerTable.tsx badge uses color-mix and does not contain #6366f1 or #ec4899", () => {
    const file = path.join(rootDir, "client/src/components/admin/AdminCustomerTable.tsx");
    const content = fs.readFileSync(file, "utf-8");
    expect(content).toContain("color-mix");
    expect(content).not.toContain("#6366f1");
    expect(content).not.toContain("#ec4899");
  });

  it("adminCategoryLabels.ts contains 'hq-transferred' key", () => {
    const file = path.join(rootDir, "client/src/lib/adminCategoryLabels.ts");
    const content = fs.readFileSync(file, "utf-8");
    expect(content).toContain('"hq-transferred"');
  });

  it("AdminInbox.tsx selected tabs do not use text-[var(--admin-accent-text)]", () => {
    const file = path.join(rootDir, "client/src/pages/AdminInbox.tsx");
    const content = fs.readFileSync(file, "utf-8");
    const tabMatch = content.match(/setStatusTab\("all"\)[\s\S]*?setStatusTab\("in_progress"\)[^>]*>/);
    expect(tabMatch).not.toBeNull();
    const tabContent = tabMatch ? tabMatch[0] : "";
    expect(tabContent).not.toContain("text-[var(--admin-accent-text)]");
  });

  it("AdminPricingRules.tsx tab container contains flex-wrap", () => {
    const file = path.join(rootDir, "client/src/pages/AdminPricingRules.tsx");
    const content = fs.readFileSync(file, "utf-8");
    expect(content).toMatch(/className="[^"]*flex\s+flex-wrap[^"]*"/);
  });

  it("AdminPricingHistory.tsx and AdminSpecialCodeStats.tsx headers contain flex-wrap", () => {
    const historyFile = path.join(rootDir, "client/src/components/admin/pricing/AdminPricingHistory.tsx");
    const historyContent = fs.readFileSync(historyFile, "utf-8");
    expect(historyContent).toMatch(/className="[^"]*justify-between\s+border-b[^"]*flex-wrap[^"]*"|className="[^"]*flex-wrap[^"]*justify-between\s+border-b[^"]*"/);

    const statsFile = path.join(rootDir, "client/src/components/admin/pricing/AdminSpecialCodeStats.tsx");
    const statsContent = fs.readFileSync(statsFile, "utf-8");
    expect(statsContent).toMatch(/className="[^"]*justify-between\s+border-b[^"]*flex-wrap[^"]*"|className="[^"]*flex-wrap[^"]*justify-between\s+border-b[^"]*"/);
  });

  it("AdminShell.css contains .admin-shell .text-primary rule with var(--admin-accent-text)", () => {
    const file = path.join(rootDir, "client/src/pages/AdminShell.css");
    const content = fs.readFileSync(file, "utf-8");
    expect(content).toMatch(/\.admin-shell\s+\.text-primary\s*\{[^}]*color:\s*var\(--admin-accent-text\);/);
  });

  it("AdminProductFormBasic.tsx contains no color: 'var(--admin-bg)', widthMm), or rgba(0,0,0,0.2)", () => {
    const file = path.join(rootDir, "client/src/components/admin/AdminProductFormBasic.tsx");
    const content = fs.readFileSync(file, "utf-8");
    expect(content).not.toContain('color: "var(--admin-bg)"');
    expect(content).not.toContain("widthMm)");
    expect(content).not.toContain("rgba(0,0,0,0.2)");
  });

  it("AdminProductForm.tsx contains flex-wrap for header buttons and tabs", () => {
    const file = path.join(rootDir, "client/src/components/admin/AdminProductForm.tsx");
    const content = fs.readFileSync(file, "utf-8");
    expect(content).toContain("flex flex-wrap gap-2");
    expect(content).toContain("flex flex-wrap border-b text-sm gap-4 gap-y-1");
  });

  it("AdminProductCatalog.css .product-upload-hint block contains --admin-text-muted", () => {
    const file = path.join(rootDir, "client/src/pages/AdminProductCatalog.css");
    const content = fs.readFileSync(file, "utf-8");
    expect(content).toMatch(/\.product-upload-hint\s*\{[^}]*var\(--admin-text-muted\)/);
  });

  it("OnboardingChecklist.tsx disabled button text does not use --admin-text-muted", () => {
    const file = path.join(rootDir, "client/src/components/admin/OnboardingChecklist.tsx");
    const content = fs.readFileSync(file, "utf-8");
    expect(content).not.toMatch(/color:\s*allDone\s*\?[^:]*:\s*["']var\(--admin-text-muted\)["']/);
  });
});



