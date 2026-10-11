import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";

describe("FX-D3 static checks", () => {
  it("AdminShell.css has min-width: 0 in .admin-shell-main and .admin-shell-content blocks", () => {
    const cssPath = resolve(__dirname, "../client/src/pages/AdminShell.css");
    const content = readFileSync(cssPath, "utf-8");

    const mainMatch = content.match(/\.admin-shell-main\s*\{([^}]+)\}/);
    expect(mainMatch).not.toBeNull();
    expect(mainMatch![1]).toContain("min-width: 0");

    const contentMatch = content.match(/\.admin-shell-content\s*\{([^}]+)\}/);
    expect(contentMatch).not.toBeNull();
    expect(contentMatch![1]).toContain("min-width: 0");
  });

  it("AdminShell.css has .admin-shell-topbar-actions rule and overflow-x: auto in 480px media query", () => {
    const cssPath = resolve(__dirname, "../client/src/pages/AdminShell.css");
    const content = readFileSync(cssPath, "utf-8");

    expect(content).toContain(".admin-shell-topbar-actions");

    const media480Match = content.match(/@media\s*\(\s*max-width:\s*480px\s*\)\s*\{([\s\S]*?)\n\}/);
    expect(media480Match).not.toBeNull();
    const mediaBlock = media480Match![1];
    expect(mediaBlock).toContain(".admin-shell-topbar-actions");
    expect(mediaBlock).toContain("overflow-x: auto");
  });

  it("LeadIntakePanel.tsx contains flexWrap: \"wrap\"", () => {
    const intakePath = resolve(__dirname, "../client/src/components/admin/LeadIntakePanel.tsx");
    const content = readFileSync(intakePath, "utf-8");
    expect(content).toContain('flexWrap: "wrap"');
  });

  it("AdminShell.css contains 0 instances of overflow-x: hidden", () => {
    const cssPath = resolve(__dirname, "../client/src/pages/AdminShell.css");
    const content = readFileSync(cssPath, "utf-8");
    const matches = content.match(/overflow-x:\s*hidden/g);
    expect(matches).toBeNull();
  });

  it("AdminCustomers.css has grid-template-columns: minmax(0, 1fr) in .admin-customers-page rule", () => {
    const cssPath = resolve(__dirname, "../client/src/pages/AdminCustomers.css");
    const content = readFileSync(cssPath, "utf-8");
    const match = content.match(/\.admin-customers-page\s*\{([^}]+)\}/);
    expect(match).not.toBeNull();
    expect(match![1]).toContain("grid-template-columns: minmax(0, 1fr)");
  });
});
