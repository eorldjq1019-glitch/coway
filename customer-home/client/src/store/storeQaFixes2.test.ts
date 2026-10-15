import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

describe("storeQaFixes2 test (ST9D QA Fixes Verification)", () => {
  const rootDir = path.resolve(__dirname, "../../..");

  it("StoreBottomBar.tsx에 text-[#c2410c] 0회, text-[var(--accent-orange-strong)] 1회", () => {
    const bottomBarPath = path.resolve(__dirname, "StoreBottomBar.tsx");
    const bottomBarCode = fs.readFileSync(bottomBarPath, "utf8");

    const matchesHardcoded = bottomBarCode.match(/text-\[#c2410c\]/g);
    expect(matchesHardcoded).toBeNull();

    const matchesToken = bottomBarCode.match(/text-\[var\(--accent-orange-strong\)\]/g);
    expect(matchesToken).not.toBeNull();
    expect(matchesToken?.length).toBe(1);
  });

  it("uxTabTargets.mjs에 /admin/scenes 0회, /admin/store-site 탭 정의 존재", () => {
    const tabTargetsPath = path.resolve(rootDir, "scripts/admin-qa/uxTabTargets.mjs");
    const tabTargetsCode = fs.readFileSync(tabTargetsPath, "utf8");

    expect(tabTargetsCode).not.toContain("/admin/scenes");
    expect(tabTargetsCode).toContain(
      `"/admin/store-site": ["메뉴 카테고리", "배너·혜택", "리뷰"]`
    );
  });
});
