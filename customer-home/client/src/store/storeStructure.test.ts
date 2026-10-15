import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { formatFee } from "./storePrice";

describe("storeStructure (ST5B 구조 및 정적 검증)", () => {
  const pagesDir = path.resolve(__dirname, "pages");
  const pageFiles = fs
    .readdirSync(pagesDir)
    .filter((f) => f.endsWith(".tsx") && !f.includes(".test."));

  it("(a) client/src/store/pages/*.tsx 중 useStoreUi(와 <StoreLayout을 동시에 사용하는 파일이 0개여야 함", () => {
    const violatingFiles: string[] = [];

    for (const file of pageFiles) {
      const content = fs.readFileSync(path.join(pagesDir, file), "utf8");
      const hasUseStoreUi = content.includes("useStoreUi(");
      const hasStoreLayout = content.includes("<StoreLayout");

      if (hasUseStoreUi && hasStoreLayout) {
        violatingFiles.push(file);
      }
    }

    expect(violatingFiles).toEqual([]);

    const storeProduct = fs.readFileSync(path.join(pagesDir, "StoreProduct.tsx"), "utf8");
    const storeProductBody = fs.readFileSync(path.join(pagesDir, "StoreProductBody.tsx"), "utf8");

    expect(storeProduct.includes("useStoreUi(")).toBe(false);
    expect(storeProductBody.includes("<StoreLayout")).toBe(false);
  });

  it("(b) 페이지 7개(StoreProduct 제외) + StoreProductBody가 useStoreTitle(을 1회 이상 호출함", () => {
    const expectedFiles = [
      "StoreHome.tsx",
      "StoreCategory.tsx",
      "StoreBenefits.tsx",
      "StoreReviews.tsx",
      "StoreSearch.tsx",
      "StoreMemberLanding.tsx",
      "StoreProductBody.tsx",
    ];

    for (const file of expectedFiles) {
      const content = fs.readFileSync(path.join(pagesDir, file), "utf8");
      expect(content.includes("useStoreTitle(")).toBe(true);
    }

    const storeProduct = fs.readFileSync(path.join(pagesDir, "StoreProduct.tsx"), "utf8");
    expect(storeProduct.includes("useStoreTitle(")).toBe(false);
  });

  it("(c) useI18n.ts 에 titleOwner === 'store' 가드가 존재해야 함", () => {
    const i18nPath = path.resolve(__dirname, "../lib/i18n/useI18n.ts");
    const i18nContent = fs.readFileSync(i18nPath, "utf8");
    expect(i18nContent.includes('titleOwner === "store"')).toBe(true);
  });

  it("(d) formatFee: null·undefined·0·-1·NaN·Infinity → null, 1234 → '1,234'", () => {
    expect(formatFee(null)).toBeNull();
    expect(formatFee(undefined)).toBeNull();
    expect(formatFee(0)).toBeNull();
    expect(formatFee(-1)).toBeNull();
    expect(formatFee(NaN)).toBeNull();
    expect(formatFee(Infinity)).toBeNull();
    expect(formatFee(-Infinity)).toBeNull();
    expect(formatFee(1234)).toBe("1,234");
    expect(formatFee(34900)).toBe("34,900");
  });
});
