import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const targetFiles = [
  path.resolve(__dirname, "../components/admin/store-site/BannerManagerTab.tsx"),
  path.resolve(__dirname, "../components/admin/store-site/BannerEditDialog.tsx"),
  path.resolve(__dirname, "../components/admin/store-site/BannerImageUploader.tsx"),
  path.resolve(__dirname, "../components/admin/store-site/BannerList.tsx"),
  path.resolve(__dirname, "../components/admin/store-site/CategoryForm.tsx"),
  path.resolve(__dirname, "../components/admin/store-site/CategoryManagerTab.tsx"),
  path.resolve(__dirname, "../components/admin/store-site/CategoryProductPicker.tsx"),
  path.resolve(__dirname, "../components/admin/store-site/CategoryTree.tsx"),
  path.resolve(__dirname, "../components/admin/store-site/ReviewManagerTab.tsx"),
  path.resolve(__dirname, "../pages/AdminStoreSite.tsx"),
];

describe("storeSiteTokens", () => {
  it("has exactly 10 target files that all exist", () => {
    expect(targetFiles).toHaveLength(10);
    for (const f of targetFiles) {
      expect(fs.existsSync(f), `File missing: ${f}`).toBe(true);
    }
  });

  it("ensures no undefined tokens (--admin-hover-bg, --admin-primary-soft, --admin-border) exist in store-site files", () => {
    const forbiddenPatterns = [
      "--admin-hover-bg",
      "--admin-primary-soft",
      "--admin-border)",
      "--admin-border,",
    ];

    for (const filePath of targetFiles) {
      const content = fs.readFileSync(filePath, "utf-8");
      for (const pattern of forbiddenPatterns) {
        const matches = content.split(pattern).length - 1;
        expect(
          matches,
          `Found ${matches} occurrences of forbidden pattern "${pattern}" in ${path.basename(filePath)}`
        ).toBe(0);
      }
    }
  });
});
