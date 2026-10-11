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
});
