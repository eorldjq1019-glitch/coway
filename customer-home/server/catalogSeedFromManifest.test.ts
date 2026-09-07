import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  seedCatalogFromManifest,
  DEFAULT_EXISTING_PRODUCTS,
} from "./db/catalogSeedFromManifest.js";
import { CATEGORY_LABELS, getCategoryLabel } from "../shared/categoryLabels.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe("C4-B: catalogSeedFromManifest 테스트", () => {
  it("1. dry-run 결과: 신규 118, 갱신 9, _bg 제외 391 variants 정확히 단언", async () => {
    const res = await seedCatalogFromManifest({ dryRun: true });

    expect(res.success).toBe(true);
    expect(res.dryRun).toBe(true);
    expect(res.newCount).toBe(118);
    expect(res.updatedCount).toBe(9);
    expect(res.skippedCount).toBe(0);
    expect(res.totalVariants).toBe(391);
    expect(res.newCount + res.updatedCount).toBe(127);
  });

  it("2. 멱등성 검증: 2회 연속 실행 시 변경 0 (신규 0, 갱신 0, 건너뜀 127)", async () => {
    const firstRun = await seedCatalogFromManifest({ dryRun: true });
    expect(firstRun.newCount).toBe(118);
    expect(firstRun.updatedCount).toBe(9);

    const simulatedDbProducts = [
      ...firstRun.details.newProducts,
      ...firstRun.details.updatedProducts,
    ];

    const secondRun = await seedCatalogFromManifest({
      dryRun: true,
      existingProducts: simulatedDbProducts,
    });

    expect(secondRun.newCount).toBe(0);
    expect(secondRun.updatedCount).toBe(0);
    expect(secondRun.skippedCount).toBe(127);
    expect(secondRun.totalVariants).toBe(391);
  });

  it("3. 카테고리 라벨 매핑: 매니페스트 15개 카테고리 전부 정상 매핑 (미매핑 0건)", () => {
    const manifestPath = path.resolve(__dirname, "../shared/productImageManifest.json");
    const manifestData = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
    const categorySlugs = Object.keys(manifestData.categories || {});

    expect(categorySlugs.length).toBe(15);

    const unmapped: string[] = [];
    for (const slug of categorySlugs) {
      const label = getCategoryLabel(slug);
      if (!label || label === slug || !CATEGORY_LABELS[slug]) {
        unmapped.push(slug);
      }
    }

    expect(unmapped).toEqual([]);
    expect(unmapped.length).toBe(0);
  });
});
