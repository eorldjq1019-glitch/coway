import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const DELETED_PARTS = [
  "client/src/components/admin/AdminDiscountSettings.tsx",
  "client/src/components/admin/LegacyShowroomFold.tsx",
  "client/src/components/admin/AdminInboxExportDialog.tsx",
  "client/src/components/admin/AdminProductTagPicker.tsx",
  "client/src/components/admin/AdminProductTagPicker.test.tsx",
  "client/src/components/admin/HelpHint.tsx",
  "client/src/components/admin/store-site/CategoryTree.tsx",
  "client/src/components/admin/PartnerOnboardingQuestWidget.tsx",
];

function scanFiles(dir: string, baseDir: string): string[] {
  let results: string[] = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "node_modules" && entry.name !== ".git") {
        results = results.concat(scanFiles(full, baseDir));
      }
    } else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.includes(".test.")) {
      results.push(full);
    }
  }
  return results;
}

describe("PL-CL1: no charCode Korean & deleted parts check", () => {
  it("client/src and server have 0 String.fromCharCode calls with Korean char codes (44032~55203)", () => {
    const baseDir = path.resolve(__dirname, "../../..");
    const clientFiles = scanFiles(path.join(baseDir, "client/src"), baseDir);
    const serverFiles = scanFiles(path.join(baseDir, "server"), baseDir);
    const allFiles = [...clientFiles, ...serverFiles];

    const violations: { file: string; line: number; text: string }[] = [];
    const regex = /String\.fromCharCode\s*\(\s*(\d+)/g;

    for (const file of allFiles) {
      const content = fs.readFileSync(file, "utf8");
      const lines = content.split("\n");
      lines.forEach((line, idx) => {
        let m: RegExpExecArray | null;
        while ((m = regex.exec(line)) !== null) {
          const code = parseInt(m[1], 10);
          if (code >= 44032 && code <= 55203) {
            violations.push({
              file: path.relative(baseDir, file),
              line: idx + 1,
              text: line.trim(),
            });
          }
        }
      });
    }

    expect(violations).toEqual([]);
  });

  it("7 deleted admin parts (and tag picker test) do not exist", () => {
    const baseDir = path.resolve(__dirname, "../../..");
    for (const rel of DELETED_PARTS) {
      const full = path.join(baseDir, rel);
      expect(fs.existsSync(full), `${rel} should not exist`).toBe(false);
    }
  });

  it("LEGACY_SCENE_TEXTS is removed from adminNavGroups.ts", () => {
    const navFile = path.resolve(__dirname, "adminNavGroups.ts");
    const content = fs.readFileSync(navFile, "utf8");
    expect(content.includes("LEGACY_SCENE_TEXTS")).toBe(false);
  });
});
