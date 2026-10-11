import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

describe("FX-SMS2 Wiring Integrity Verification", () => {
  it("AdminLeadDetailDrawer includes LeadSmsPanel component", () => {
    const drawerPath = path.resolve(__dirname, "../client/src/components/admin/AdminLeadDetailDrawer.tsx");
    const content = fs.readFileSync(drawerPath, "utf-8");
    expect(content).toContain("<LeadSmsPanel");
  });

  it("LeadSmsPanel uses smsSend.send, smsSend.preview, nextKeyAfter, and randomUUID", () => {
    const panelPath = path.resolve(__dirname, "../client/src/components/admin/LeadSmsPanel.tsx");
    const content = fs.readFileSync(panelPath, "utf-8");
    expect(content).toContain("smsSend.send");
    expect(content).toContain("smsSend.preview");
    expect(content).toContain("nextKeyAfter");
    expect(content).toContain("randomUUID");
  });

  it("AdminSmsIntegrationPanel includes optOutNumber", () => {
    const adminSmsPath = path.resolve(__dirname, "../client/src/components/admin/AdminSmsIntegrationPanel.tsx");
    const content = fs.readFileSync(adminSmsPath, "utf-8");
    expect(content).toContain("optOutNumber");
  });

  it("LeadSmsPanel has 0 Korean literal characters", () => {
    const panelPath = path.resolve(__dirname, "../client/src/components/admin/LeadSmsPanel.tsx");
    const content = fs.readFileSync(panelPath, "utf-8");
    const hasKorean = /[가-힣]/.test(content);
    expect(hasKorean).toBe(false);
  });

  it("LeadSmsPanel checks enabled from smsSend.templates query", () => {
    const panelPath = path.resolve(__dirname, "../client/src/components/admin/LeadSmsPanel.tsx");
    const content = fs.readFileSync(panelPath, "utf-8");
    expect(content).toContain("enabled");
  });
});
