import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";

describe("PL-MOB3 모바일 레이아웃 및 약관 미리보기 기본값 검증", () => {
  it("(a) AdminDeveloperConsole.css 모바일 미디어쿼리 규칙 검증", () => {
    const cssPath = path.resolve(__dirname, "../../pages/AdminDeveloperConsole.css");
    const content = fs.readFileSync(cssPath, "utf-8");

    expect(content).toMatch(/@media\s*\(\s*max-width:\s*640px\s*\)/);
    const mediaBlockMatch = content.match(/@media\s*\(\s*max-width:\s*640px\s*\)\s*\{([\s\S]*?\n\})/);
    expect(mediaBlockMatch).toBeTruthy();
    const mediaContent = mediaBlockMatch ? mediaBlockMatch[1] : "";

    expect(mediaContent).toMatch(/\.dev-emergency-banner[\s\S]*?flex-wrap:\s*wrap/);
    expect(mediaContent).toMatch(/\.emergency-info[\s\S]*?min-width:\s*0/);
    expect(mediaContent).toMatch(/\.emergency-toggle-btn[\s\S]*?width:\s*100%/);
  });

  it("(b) AdminPartnerStyles.css 모바일 2열 미디어쿼리 규칙 검증", () => {
    const cssPath = path.resolve(__dirname, "../../pages/AdminPartnerStyles.css");
    const content = fs.readFileSync(cssPath, "utf-8");

    expect(content).toMatch(/\.metric-grid\s*\{[\s\S]*?grid-template-columns:\s*repeat\(auto-fit,\s*minmax\(180px,\s*1fr\)\)/);
    expect(content).toMatch(/@media\s*\(\s*max-width:\s*640px\s*\)/);
    const mediaBlockMatch = content.match(/@media\s*\(\s*max-width:\s*640px\s*\)\s*\{([\s\S]*?)\}/);
    expect(mediaBlockMatch).toBeTruthy();
    const mediaContent = mediaBlockMatch ? mediaBlockMatch[1] : "";

    expect(mediaContent).toMatch(/\.metric-grid[\s\S]*?grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  });

  it("(c) AdminLegalDocs.tsx 편집칸 먼저 — QA legal.update 가 textarea 를 기다린다", () => {
    const tsxPath = path.resolve(__dirname, "../../pages/AdminLegalDocs.tsx");
    const content = fs.readFileSync(tsxPath, "utf-8");

    expect(content).toMatch(/const\s+\[previewMode,\s*setPreviewMode\]\s*=\s*useState\(false\)/);
    expect(content).not.toMatch(/previewMode,\s*setPreviewMode\]\s*=\s*useState\(true\)/);
  });
});
