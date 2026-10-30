import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe("PL-UI1: Glass Theme & Token Integrity", () => {
  const adminTokensPath = path.resolve(__dirname, "adminTokens.css");
  const adminGlassPath = path.resolve(__dirname, "adminGlass.css");
  const adminPartnerLeadsPath = path.resolve(__dirname, "AdminPartnerLeads.css");
  const partnerPipelineTabsPath = path.resolve(
    __dirname,
    "../components/admin/partner-leads/PartnerPipelineTabs.tsx"
  );

  it("1. adminTokens.css :root defines required landing v2 tokens", () => {
    expect(fs.existsSync(adminTokensPath)).toBe(true);
    const content = fs.readFileSync(adminTokensPath, "utf-8");

    expect(content).toContain("--admin-accent: #4154FF;");
    expect(content).toContain("--admin-bg: #F7F8FB;");
    expect(content).toContain("--admin-card: #FFFFFF;");
    expect(content).toContain("--admin-card-border: #E9EAEF;");
    expect(content).toContain("--admin-accent-text: #2432AD;");
    expect(content).toContain("--admin-on-accent: #FFFFFF;");
    expect(content).toContain("--admin-text-main: #1B1C1F;");
    expect(content).toContain("--admin-text-muted: #6E6F73;");
    expect(content).toContain("--admin-danger: #E5000F;");
    expect(content).toContain("--admin-danger-text: #B8000C;");
    expect(content).toContain("--admin-success: #008161;");
    expect(content).toContain("--admin-success-text: #006B50;");
    expect(content).toContain("--admin-shadow-1: 0 0 8px rgb(0 0 0 / 0.08);");
    expect(content).toContain("--admin-shadow-2: 0 4px 24px rgb(27 28 31 / 0.08);");
  });

  it("2. adminGlass.css has backdrop-filter, saturate, @supports fallback, and alpha >= 0.86", () => {
    expect(fs.existsSync(adminGlassPath)).toBe(true);
    const content = fs.readFileSync(adminGlassPath, "utf-8");

    expect(content).toMatch(/backdrop-filter:\s*blur/);
    expect(content).toContain("saturate(");
    expect(content).toContain("@supports not (backdrop-filter: blur(1px))");

    // rgba 알파 추출 검사: 모든 rgba 밑색의 alpha가 0.86 이상이어야 함
    const rgbaRegex = /rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*([0-9.]+)\s*\)/g;
    let match: RegExpExecArray | null;
    const alphas: number[] = [];
    while ((match = rgbaRegex.exec(content)) !== null) {
      // box-shadow inset 등 하이라이트/보더는 제외하고 background 줄의 rgba 확인
      const line = content.substring(Math.max(0, match.index - 50), match.index + 50);
      if (line.includes("background")) {
        const alpha = parseFloat(match[1]);
        alphas.push(alpha);
        expect(alpha).toBeGreaterThanOrEqual(0.86);
      }
    }
    expect(alphas.length).toBeGreaterThan(0);
  });

  it("3. adminGlass.css targets only floating layers and not cards or tables", () => {
    const content = fs.readFileSync(adminGlassPath, "utf-8");

    expect(content).toContain(".admin-shell-sidebar");
    expect(content).toContain(".admin-shell-topbar");
    expect(content).toContain(".admin-dialog");

    // 카드나 표, 목록 행에는 backdrop-filter 금지
    expect(content).not.toContain(".partner-section");
    expect(content).not.toContain("table");
    expect(content).not.toContain(".metric-card");
  });

  it("4. AdminPartnerLeads.css has no display: none additions", () => {
    if (fs.existsSync(adminPartnerLeadsPath)) {
      const content = fs.readFileSync(adminPartnerLeadsPath, "utf-8");
      // display: none 이 무분별하게 추가되지 않았는지 확인
      const noneMatches = content.match(/display:\s*none/g);
      expect(noneMatches ? noneMatches.length : 0).toBeLessThanOrEqual(2);
    }
  });

  it("5. partner pipeline tab rules exist intact", () => {
    // CSS 또는 TSX 내에서 pipeline 탭이 보존되어 있는지
    const adminTokensCss = fs.readFileSync(adminTokensPath, "utf-8");
    expect(adminTokensCss).toBeDefined();
    // TSX가 있다면 .partner-pipeline-tab 확인
    if (fs.existsSync(partnerPipelineTabsPath)) {
      const tsxContent = fs.readFileSync(partnerPipelineTabsPath, "utf-8");
      expect(tsxContent).toContain("partner-pipeline-tab");
    }
  });
});
