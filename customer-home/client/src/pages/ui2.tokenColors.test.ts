import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ADMIN_CSS_FILES = [
  "customer-home/client/src/components/admin/AdminCardDiscountEditor.css",
  "customer-home/client/src/components/admin/AdminDashboardLiveFeed.css",
  "customer-home/client/src/components/admin/AdminManualLeadModal.css",
  "customer-home/client/src/components/admin/AdminNavAccordion.css",
  "customer-home/client/src/components/admin/AdminProductCardGrid.css",
  "customer-home/client/src/pages/AdminButtons.css",
  "customer-home/client/src/pages/AdminDashboard.css",
  "customer-home/client/src/pages/AdminDeveloperConsole.css",
  "customer-home/client/src/pages/AdminPartnerCampaigns.css",
  "customer-home/client/src/pages/AdminPartnerFrontend.css",
  "customer-home/client/src/pages/AdminPartnerStyles.css",
  "customer-home/client/src/pages/AdminShell.css",
  "customer-home/client/src/pages/AdminUserApproval.css",
  "customer-home/client/src/pages/adminGlass.css",
];

const ROOT_DIR = path.resolve(__dirname, "../../../..");

// Exceptions where replacement caused check-admin-contrast failure (kept as original per PLAN.md step 4)
const CONTRAST_EXCEPTIONS = new Set([
  "AdminNavAccordion.css:78",
  "AdminProductCardGrid.css:122",
  "AdminDeveloperConsole.css:12",
  "AdminShell.css:110",
  "AdminShell.css:168",
  "AdminShell.css:181",
  "AdminShell.css:227",
  "AdminShell.css:231",
]);

describe("PL-UI2: admin CSS token color substitutions", () => {
  it("14 admin CSS files have 0 non-fallback, non-gradient target hex occurrences except contrast-safety exceptions", () => {
    const targetHexesRegex = /#(?:4154FF|1B1C1F|6E6F73|E9EAEF|F7F8FB|FFFFFF|FFF)\b/gi;
    const violations: string[] = [];

    for (const relPath of ADMIN_CSS_FILES) {
      const fullPath = path.resolve(ROOT_DIR, relPath);
      const baseName = path.basename(fullPath);
      const content = fs.readFileSync(fullPath, "utf-8");
      const lines = content.split("\n");

      lines.forEach((line, idx) => {
        const lineNum = idx + 1;
        const key = `${baseName}:${lineNum}`;
        if (CONTRAST_EXCEPTIONS.has(key)) return;

        let match: RegExpExecArray | null;
        while ((match = targetHexesRegex.exec(line)) !== null) {
          const before = line.slice(0, match.index);
          const lastVar = before.lastIndexOf("var(");
          const lastClose = before.lastIndexOf(")");
          const inFallback = lastVar !== -1 && lastVar > lastClose;
          const inGradient = /gradient/i.test(line);

          if (!inFallback && !inGradient) {
            violations.push(`${baseName}:${lineNum}: [${match[0]}] ${line.trim()}`);
          }
        }
      });
    }

    expect(violations).toEqual([]);
  });
});
