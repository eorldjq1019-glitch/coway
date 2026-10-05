import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const EXPECTED_TOKENS = [
  "--admin-bg",
  "--admin-card",
  "--admin-card-border",
  "--admin-accent",
  "--admin-accent-text",
  "--admin-on-accent",
  "--admin-text-main",
  "--admin-text-muted",
  "--admin-danger",
  "--admin-danger-text",
  "--admin-danger-soft",
  "--admin-danger-border",
  "--admin-warning",
  "--admin-warning-text",
  "--admin-warning-soft",
  "--admin-warning-border",
  "--admin-success",
  "--admin-success-text",
  "--admin-success-soft",
  "--admin-success-border",
];

describe("adminTokens.css & global token injection", () => {
  const adminTokensPath = path.resolve(__dirname, "adminTokens.css");
  const adminShellCssPath = path.resolve(__dirname, "AdminShell.css");
  const adminShellTsxPath = path.resolve(__dirname, "AdminShell.tsx");
  const adminAuthTsxPath = path.resolve(__dirname, "AdminAuth.tsx");

  it("adminTokens.css defines all required tokens in :root", () => {
    expect(fs.existsSync(adminTokensPath)).toBe(true);
    const content = fs.readFileSync(adminTokensPath, "utf-8");
    expect(content).toMatch(/:root\s*\{/);

    for (const token of EXPECTED_TOKENS) {
      expect(content).toContain(token);
    }
  });

  it("AdminAuth.tsx and AdminShell.tsx both import adminTokens.css", () => {
    const shellContent = fs.readFileSync(adminShellTsxPath, "utf-8");
    const authContent = fs.readFileSync(adminAuthTsxPath, "utf-8");

    expect(shellContent).toContain('import "./adminTokens.css";');
    expect(authContent).toContain('import "./adminTokens.css";');
  });

  it("AdminShell.css maintains dark theme override with --admin-bg", () => {
    const shellCssContent = fs.readFileSync(adminShellCssPath, "utf-8");
    expect(shellCssContent).toMatch(/\.admin-shell\.admin-shell-dark[\s\S]*?--admin-bg:/);
  });
});
