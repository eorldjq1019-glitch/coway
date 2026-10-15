import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("ST9F 관리자 미정의 색 이름 별칭 및 토큰 무결성 검증", () => {
  const pagesDir = path.resolve(__dirname);
  const clientSrcDir = path.resolve(__dirname, "..");
  const adminTokensPath = path.join(pagesDir, "adminTokens.css");
  const adminShellPath = path.join(pagesDir, "AdminShell.css");

  const adminTokensCss = fs.readFileSync(adminTokensPath, "utf-8");
  const adminShellCss = fs.readFileSync(adminShellPath, "utf-8");

  const expectedAliases = [
    "--admin-accent-border",
    "--admin-accent-soft",
    "--admin-bg-card",
    "--admin-border",
    "--admin-card-bg",
    "--admin-card-inner",
    "--admin-hover-bg",
    "--admin-info-border",
    "--admin-info-soft",
  ];

  it("1. 9개 별칭 이름이 adminTokens.css에 '--이름:' 형태로 각 1회 이상 정의되어 있다", () => {
    for (const name of expectedAliases) {
      const regex = new RegExp(`${name}\\s*:`, "g");
      const matches = adminTokensCss.match(regex);
      expect(matches, `${name} 토큰이 adminTokens.css에 정의되어 있어야 합니다.`).toBeTruthy();
      expect(matches?.length ?? 0).toBeGreaterThanOrEqual(1);
    }
  });

  it("2. 별칭 블록 선택자가 .admin-shell을 포함한다", () => {
    // 별칭 블록이 .admin-shell 선택자를 포함하여 다크 모드 셸에서도 재계산되도록 보장
    const aliasBlockMatch = adminTokensCss.match(/([^{}]+)\{[^{}]*--admin-card-bg:[^{}]*\}/);
    expect(aliasBlockMatch, "별칭 정의 블록이 발견되어야 합니다.").toBeTruthy();
    const selector = aliasBlockMatch?.[1] ?? "";
    expect(selector).toContain(".admin-shell");
  });

  it("3. AdminShell.css 다크 블록(.admin-shell.admin-shell-dark)에 --admin-info-soft-base가 정의되어 있다", () => {
    const darkBlockMatch = adminShellCss.match(/\.admin-shell\.admin-shell-dark\s*\{([^}]+)\}/);
    expect(darkBlockMatch, ".admin-shell-dark 블록이 존재해야 합니다.").toBeTruthy();
    const darkBody = darkBlockMatch?.[1] ?? "";
    expect(darkBody).toMatch(/--admin-info-soft-base\s*:/);
    expect(darkBody).toMatch(/--admin-info-border-base\s*:/);
  });

  it("4. client/src의 tsx·css에서 사용하는 var(--admin-…) 이름 전수가 정의되어 있다 (정의 없는 이름 0개)", () => {
    const scanFilesRecursively = (dir: string): string[] => {
      const files: string[] = [];
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (!["node_modules", "dist", ".git", ".next"].includes(entry.name)) {
            files.push(...scanFilesRecursively(fullPath));
          }
        } else if (entry.isFile() && (entry.name.endsWith(".tsx") || entry.name.endsWith(".css") || entry.name.endsWith(".ts"))) {
          files.push(fullPath);
        }
      }
      return files;
    };

    const targetFiles = scanFilesRecursively(clientSrcDir);
    const usedAdminTokens = new Set<string>();

    for (const filePath of targetFiles) {
      const content = fs.readFileSync(filePath, "utf-8");
      const varMatches = content.matchAll(/var\((--admin-[a-zA-Z0-9_-]+)/g);
      for (const m of varMatches) {
        usedAdminTokens.add(m[1]);
      }
    }

    const definedAdminTokens = new Set<string>();
    const combinedTokensCss = `${adminTokensCss}\n${adminShellCss}`;
    const defMatches = combinedTokensCss.matchAll(/(--admin-[a-zA-Z0-9_-]+)\s*:/g);
    for (const m of defMatches) {
      definedAdminTokens.add(m[1]);
    }

    const undefinedTokens = Array.from(usedAdminTokens).filter((token) => !definedAdminTokens.has(token));

    expect(
      undefinedTokens,
      `정의되지 않은 --admin-* 토큰이 ${undefinedTokens.length}개 발견되었습니다: [${undefinedTokens.join(", ")}]`,
    ).toEqual([]);
    expect(undefinedTokens.length).toBe(0);
  });
});
