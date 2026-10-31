import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { NAV_GROUPS } from "@/lib/adminNavGroups";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "../../..");

const NON_TEST_SOURCES = [
  "customer-home/client/src/components/admin/AdminCommissionTableCard.tsx",
  "customer-home/client/src/components/admin/AdminPartnerCareerSection.tsx",
  "customer-home/client/src/components/admin/AdminPartnerCommissionTab.tsx",
  "customer-home/client/src/components/admin/AdminPartnerHeroCopyCard.tsx",
  "customer-home/client/src/components/admin/AdminPartnerHeroSection.tsx",
  "customer-home/client/src/components/admin/AdminReferralSettlementCard.tsx",
  "customer-home/client/src/components/admin/PartnerReviewPanel.tsx",
  "customer-home/client/src/components/admin/charts/FunnelBars.tsx",
  "customer-home/client/src/components/admin/kanban/kanbanDrop.ts",
  "customer-home/client/src/components/admin/partner-leads/partnerLeadTexts.ts",
  "customer-home/client/src/lib/adminHelp/screens/operations.ts",
  "customer-home/client/src/lib/adminHelp/screens/partners.ts",
  "customer-home/client/src/lib/adminNavGroups.ts",
  "customer-home/client/src/lib/auditLogText.ts",
  "customer-home/client/src/lib/confirmTexts.ts",
  "customer-home/client/src/lib/partnerWithdrawTexts.ts",
  "customer-home/client/src/lib/referralLink.ts",
  "customer-home/client/src/lib/rewardTexts.ts",
  "customer-home/client/src/locales/ko.json",
  "customer-home/client/src/pages/AdminPartnerAnalytics.tsx",
  "customer-home/client/src/pages/AdminPartnerCampaigns.tsx",
  "customer-home/client/src/pages/AdminPartnerContent.tsx",
  "customer-home/client/src/pages/AdminPartnerFrontend.tsx",
  "customer-home/client/src/pages/AdminPartnerHub.tsx",
  "customer-home/client/src/pages/AdminPartnerLeads.tsx",
  "customer-home/client/src/pages/AdminPartnerSiteSettings.tsx",
  "customer-home/client/src/pages/AdminPricingRules.tsx",
  "customer-home/scripts/admin-qa/scenarios/routes-all.mjs",
  "customer-home/scripts/admin-qa/uxTabTargets.mjs",
  "customer-home/client/src/components/admin/partner-leads/PartnerLeadRow.tsx",
];

describe("PL-JT2 admin brand name", () => {
  it("owns non-test sources do not contain '세컨드잡'", () => {
    const hits: string[] = [];
    for (const relPath of NON_TEST_SOURCES) {
      const fullPath = path.resolve(repoRoot, "..", relPath);
      const content = fs.readFileSync(fullPath, "utf-8");
      if (content.includes("세컨드잡")) {
        hits.push(relPath);
      }
    }
    expect(hits).toEqual([]);
  });

  it("adminNavGroups partners group title and items have 장팀장렌탈", () => {
    const partnersGroup = NAV_GROUPS.find((g) => g.id === "partners");
    expect(partnersGroup).toBeDefined();
    expect(partnersGroup?.title).toBe("장팀장렌탈");
    const labels = partnersGroup?.items.map((i) => i.label) ?? [];
    expect(labels).toContain("장팀장렌탈 지원자");
    expect(labels).toContain("장팀장렌탈 운영");
  });
});
