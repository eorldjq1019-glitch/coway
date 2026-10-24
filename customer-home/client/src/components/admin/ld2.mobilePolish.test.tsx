import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { PARTNER_LEAD_TEXTS } from "./partner-leads/partnerLeadTexts";

describe("PL-LD2 mobile polish regression suite", () => {
  const baseDir = path.resolve(__dirname, "../../..");

  it("(a) AdminPartnerLeads.css 768px block hides head with !important and flex rule only targets .lead-row-advanced", () => {
    const css = fs.readFileSync(
      path.join(baseDir, "src/pages/AdminPartnerLeads.css"),
      "utf8"
    );
    expect(css).toMatch(
      /\.lead-table-head-advanced\s*\{\s*display:\s*none\s*!important;\s*\}/
    );
    const mediaBlock = css.split(/@media\s*\([^)]*768px[^)]*\)\s*\{/)[1] || "";
    expect(mediaBlock).not.toMatch(
      /\.lead-table-head-advanced,\s*\.lead-row-advanced\s*\{/
    );
    expect(mediaBlock).toMatch(/\.lead-row-advanced\s*\{/);
  });

  it('(b) PARTNER_LEAD_TEXTS.noUtm === "유입 경로 없음"', () => {
    expect(PARTNER_LEAD_TEXTS.noUtm).toBe("유입 경로 없음");
  });

  it("(c) AdminPartnerLeads.css has white-space: nowrap for .partner-tag and appearance: none for select", () => {
    const css = fs.readFileSync(
      path.join(baseDir, "src/pages/AdminPartnerLeads.css"),
      "utf8"
    );
    expect(css).toMatch(/\.partner-tag\s*\{[^}]*white-space:\s*nowrap/);
    expect(css).toMatch(
      /\.lead-row\s+select,\s*\.partner-filter-chips-row\s+\.admin-filter-select\s*\{[^}]*appearance:\s*none/
    );
  });

  it("(d) ComplianceFlags.tsx pending badge has whitespace-nowrap and shrink-0", () => {
    const tsx = fs.readFileSync(
      path.join(baseDir, "src/components/admin/ComplianceFlags.tsx"),
      "utf8"
    );
    expect(tsx).toMatch(/whitespace-nowrap\s+shrink-0/);
    expect(tsx).toMatch(/flex\s+items-center\s+justify-between\s+gap-3/);
  });

  it("(e) AdminHandoverNotes.css has @media (max-width: 640px) and AdminHandoverNotes.tsx removes duplicate nowrap inline style", () => {
    const css = fs.readFileSync(
      path.join(baseDir, "src/components/admin/AdminHandoverNotes.css"),
      "utf8"
    );
    const tsx = fs.readFileSync(
      path.join(baseDir, "src/components/admin/AdminHandoverNotes.tsx"),
      "utf8"
    );
    expect(css).toMatch(/@media\s*\(\s*max-width:\s*640px\s*\)/);
    expect(css).toMatch(/\.admin-handover-head\s*\{/);
    expect((tsx.match(/whiteSpace:\s*["']nowrap["']/g) || []).length).toBe(0);
  });

  it("(f) AdminInbox.tsx removes Realtime polling, has flex-wrap, buttons have whitespace-nowrap", () => {
    const inboxTsx = fs.readFileSync(
      path.join(baseDir, "src/pages/AdminInbox.tsx"),
      "utf8"
    );
    const exportBtnTsx = fs.readFileSync(
      path.join(baseDir, "src/components/admin/AdminInboxExportButton.tsx"),
      "utf8"
    );
    const hqBtnTsx = fs.readFileSync(
      path.join(baseDir, "src/components/admin/HqReportExportButton.tsx"),
      "utf8"
    );
    expect(inboxTsx).not.toContain("Realtime polling");
    expect(inboxTsx).toMatch(/flex\s+flex-wrap\s+items-center\s+gap-2/);
    expect(inboxTsx).toMatch(/whitespace-nowrap/);
    expect(exportBtnTsx).toMatch(/whitespace-nowrap/);
    expect(hqBtnTsx).toMatch(/whitespace-nowrap/);
  });

  it("(g) AdminHandoverNotes.css resets flex on .admin-handover-head > div:first-child in 640px media block", () => {
    const css = fs.readFileSync(
      path.join(baseDir, "src/components/admin/AdminHandoverNotes.css"),
      "utf8"
    );
    const mediaBlock = css.split(/@media\s*\(\s*max-width:\s*640px\s*\)\s*\{/)[1] || "";
    expect(mediaBlock).toMatch(
      /\.admin-handover-head\s*>\s*div:first-child\s*\{[^}]*flex:\s*0\s+0\s+auto/
    );
  });
});
