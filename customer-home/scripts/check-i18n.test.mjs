import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import os from "os";
import { fileURLToPath } from "url";
import { scanKoreanLiterals, scanTsFiles } from "./check-i18n.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe("HOTFIX9-F: check-i18n 감시력 검증 (스캐너 실효성)", () => {
  it("임시 디렉터리에 AdminFoo.tsx(한글 1개)와 Bar.tsx(0개) 스캔 시 위반 1건이 AdminFoo.tsx로 보고된다", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "check-i18n-test-"));
    try {
      const adminFile = path.join(tmpDir, "AdminFoo.tsx");
      const barFile = path.join(tmpDir, "Bar.tsx");

      fs.writeFileSync(adminFile, `export const AdminFoo = () => <div>한글텍스트</div>;`, "utf8");
      fs.writeFileSync(barFile, `export const Bar = () => <div>EnglishOnly</div>;`, "utf8");

      const result = scanKoreanLiterals(tmpDir);

      expect(result.total).toBe(1);
      expect(result.violations.length).toBe(1);
      expect(result.violations[0].file).toContain("AdminFoo.tsx");
      expect(result.violations[0].count).toBe(1);
      expect(result.violations.some((v) => v.file.includes("Bar.tsx"))).toBe(false);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("실제로 AdminAuth.tsx가 검사 대상 목록에 포함됨을 함수 호출로 단언", () => {
    const scanned = scanTsFiles(path.resolve(__dirname, "../client/src"));
    const containsAdminAuth = scanned.some((filePath) => filePath.includes("AdminAuth.tsx"));
    expect(containsAdminAuth).toBe(true);
  });
});
