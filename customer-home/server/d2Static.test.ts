import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";

describe("FX-D2 static checks", () => {
  it("AdminShell.css has overflow-x: clip in .admin-shell and no overflow-x: hidden", () => {
    const cssPath = resolve(__dirname, "../client/src/pages/AdminShell.css");
    const content = readFileSync(cssPath, "utf-8");
    const adminShellMatch = content.match(/\.admin-shell\s*\{([^}]+)\}/);
    expect(adminShellMatch).not.toBeNull();
    const ruleBlock = adminShellMatch![1];
    expect(ruleBlock).toContain("overflow-x: clip;");
    expect(ruleBlock).not.toContain("overflow-x: hidden;");
  });

  it("PromoBarForm.tsx does not contain id=\"promo-consent\" or id=\"promo-marketing\"", () => {
    const promoPath = resolve(__dirname, "../client/src/components/promo/PromoBarForm.tsx");
    const content = readFileSync(promoPath, "utf-8");
    expect(content).not.toContain('id="promo-consent"');
    expect(content).not.toContain('id="promo-marketing"');
  });

  it("NotificationBell.tsx has 2 or more onError handlers", () => {
    const notifPath = resolve(__dirname, "../client/src/components/admin/NotificationBell.tsx");
    const content = readFileSync(notifPath, "utf-8");
    const matches = content.match(/onError\s*:/g);
    expect(matches).not.toBeNull();
    expect(matches!.length).toBeGreaterThanOrEqual(2);
  });

  it("ConfirmIntake.tsx uses confirmIntake.goHome", () => {
    const intakePath = resolve(__dirname, "../client/src/pages/ConfirmIntake.tsx");
    const content = readFileSync(intakePath, "utf-8");
    expect(content).toContain("confirmIntake.goHome");
  });
});
