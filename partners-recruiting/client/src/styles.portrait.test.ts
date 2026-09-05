import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("Portrait Style Governance (PE2)", () => {
  const clientDir = path.resolve(__dirname, "..");
  const srcDir = path.resolve(__dirname);
  const indexCss = fs.readFileSync(path.join(srcDir, "index.css"), "utf-8");
  const tokensCss = fs.readFileSync(path.join(srcDir, "tokens.portrait.css"), "utf-8");
  const qualityCss = fs.readFileSync(path.join(srcDir, "quality.css"), "utf-8");
  const indexHtml = fs.readFileSync(path.join(clientDir, "index.html"), "utf-8");

  it("(a) CSS 파일에 시안 블루 hex가 0건이다", () => {
    const cyanRegex = /26a9e0|22a9df|1ca6de|28abe0|28a9df|68c8ef|e6f7fd|d7edf6/i;
    const allCss = indexCss + "\n" + tokensCss + "\n" + qualityCss;
    expect(cyanRegex.test(allCss)).toBe(false);
  });

  it("(b) --gradient-rainbow-spectrum 참조가 정확히 .rainbow-outline, .rainbow-word, .rainbow-mark 3개 셀렉터에만 존재한다", () => {
    const lines = tokensCss.split("\n");
    const refLines = lines.filter((l) => l.includes("var(--gradient-rainbow-spectrum)"));
    expect(refLines.length).toBe(3);

    expect(indexCss.includes("var(--gradient-rainbow-spectrum)")).toBe(false);
    expect(qualityCss.includes("var(--gradient-rainbow-spectrum)")).toBe(false);
  });

  it("(c) ChosunGu 및 fonts.googleapis가 CSS와 index.html에 0건이다", () => {
    const combined = indexCss + "\n" + tokensCss + "\n" + qualityCss + "\n" + indexHtml;
    expect(/ChosunGu/i.test(combined)).toBe(false);
    expect(/fonts\.googleapis/i.test(combined)).toBe(false);
  });

  it("(d) 760px 고정폭이 CSS, index.html 및 TSX 파일들에 0건이다", () => {
    const combined = indexCss + "\n" + tokensCss + "\n" + qualityCss + "\n" + indexHtml;
    expect(combined.includes("760px")).toBe(false);

    const checkDirs = [path.join(srcDir, "pages"), path.join(srcDir, "components")];
    for (const dir of checkDirs) {
      const files = fs.readdirSync(dir).filter((f) => f.endsWith(".tsx") && !f.endsWith(".test.tsx"));
      for (const f of files) {
        const text = fs.readFileSync(path.join(dir, f), "utf-8");
        expect(text.includes("760px")).toBe(false);
      }
    }
  });

  it("(e) box-shadow 단일 투명도가 8% (.08) 초과하지 않는다", () => {
    const combined = indexCss + "\n" + tokensCss + "\n" + qualityCss;
    const highOpacityShadow = /rgba\(0,\s*0,\s*0,\s*0\.(?:[1-9]\d*|09)\)/;
    expect(highOpacityShadow.test(combined)).toBe(false);
  });

  it("(f) 오렌지 hex(#e8893a, #c9641d)는 WalletCard.tsx / .wallet-* 셀렉터 밖에서 0건이다", () => {
    const orangeRegex = /#e8893a|#c9641d/i;
    const cssLines = (indexCss + "\n" + tokensCss + "\n" + qualityCss).split("\n");
    for (const line of cssLines) {
      if (orangeRegex.test(line)) {
        expect(line.includes(".wallet")).toBe(true);
      }
    }
  });

  it("(g) 모든 pages/*.tsx 파일에서 .rainbow-outline 등장 횟수가 최대 1개이다", () => {
    const pagesDir = path.join(srcDir, "pages");
    const files = fs.readdirSync(pagesDir).filter((f) => f.endsWith(".tsx") && !f.endsWith(".test.tsx"));
    for (const file of files) {
      const content = fs.readFileSync(path.join(pagesDir, file), "utf-8");
      const count = (content.match(/rainbow-outline/g) || []).length;
      expect(count).toBeLessThanOrEqual(1);
    }
  });

  it("(h) #fee500 카카오 노란색이 TSX 및 CSS 파일에 0건이다", () => {
    const allCss = indexCss + "\n" + tokensCss + "\n" + qualityCss;
    expect(/fee500/i.test(allCss)).toBe(false);

    const checkDirs = [path.join(srcDir, "pages"), path.join(srcDir, "components")];
    for (const dir of checkDirs) {
      const files = fs.readdirSync(dir).filter((f) => f.endsWith(".tsx") && !f.endsWith(".test.tsx"));
      for (const f of files) {
        const text = fs.readFileSync(path.join(dir, f), "utf-8");
        expect(/fee500/i.test(text)).toBe(false);
      }
    }
  });

  it("(i) 기본 Tailwind shadow-(sm|md|lg)가 client/src/**/*.tsx 커스텀 파일들에 0건이다", () => {
    function findTsxFiles(dir: string): string[] {
      const results: string[] = [];
      const list = fs.readdirSync(dir, { withFileTypes: true });
      for (const ent of list) {
        if (ent.name === "node_modules" || ent.name === "ui") continue;
        const full = path.join(dir, ent.name);
        if (ent.isDirectory()) {
          results.push(...findTsxFiles(full));
        } else if (ent.isFile() && ent.name.endsWith(".tsx") && !ent.name.endsWith(".test.tsx")) {
          if (ent.name !== "AIChatBox.tsx" && ent.name !== "PartnerContractModal.tsx") {
            results.push(full);
          }
        }
      }
      return results;
    }

    const allTsxFiles = findTsxFiles(srcDir);
    expect(allTsxFiles.length).toBeGreaterThanOrEqual(10);
    const rawShadowRegex = /(?<!var\(--)shadow-(?:sm|md|lg)\b(?![^[]*\])/;
    for (const file of allTsxFiles) {
      const content = fs.readFileSync(file, "utf-8");
      expect(rawShadowRegex.test(content)).toBe(false);
    }
  });
});
