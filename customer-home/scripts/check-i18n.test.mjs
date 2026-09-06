import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const checkI18nPath = path.resolve(__dirname, "check-i18n.mjs");

describe("HOTFIX9-D0: check-i18n guard and scan scope", () => {
  it("check-i18n.mjs 소스에 /admin/ 제외·startsWith('Admin') 제외·파일명 allowlist가 없음을 단언", () => {
    const source = fs.readFileSync(checkI18nPath, "utf-8");

    // /admin/ 제외 조건 부재 단언
    expect(source).not.toContain("/admin/");
    expect(source).not.toMatch(/includes\(['"`][^'"`]*admin[^'"`]*['"`]\)/i);

    // startsWith("Admin") 제외 조건 부재 단언
    expect(source).not.toMatch(/startsWith\(\s*["']Admin["']\s*\)/);

    // 파일명 allowlist 부재 단언
    expect(source).not.toMatch(/allowlist|isIncludedAdmin/i);
  });

  it("실제로 AdminAuth.tsx가 검사 대상 목록에 포함됨을 함수 호출로 단언", async () => {
    const mod = await import("./check-i18n.mjs");
    expect(typeof mod.scanTsFiles).toBe("function");
    const scanned = mod.scanTsFiles(path.resolve(__dirname, "../client/src"));
    const containsAdminAuth = scanned.some((filePath) => filePath.includes("AdminAuth.tsx"));
    expect(containsAdminAuth).toBe(true);
  });
});
