import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { seedCatalogFromManifest } from "./db/catalogSeedFromManifest.js";
import { assertSeedTarget } from "./db/catalogSeedGuard.js";
import { CATEGORY_LABELS, getCategoryLabel } from "../shared/categoryLabels.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe("C4-B-FIX: catalogSeedFromManifest fail-closed 테스트", () => {
  it("1. dry-run 결과: 신규 118, 갱신 9, 샌드 베이지 포함 476 variants 및 fallback 소스 단언", async () => {
    const res = await seedCatalogFromManifest({ dryRun: true, hasCredentials: false });

    expect(res.success).toBe(true);
    expect(res.dryRun).toBe(true);
    expect(res.existingSource).toBe("fallback");
    expect(res.newCount).toBe(118);
    expect(res.updatedCount).toBe(9);
    expect(res.skippedCount).toBe(0);
    expect(res.totalVariants).toBe(476);
    expect(res.newCount + res.updatedCount).toBe(127);
  });

  it("2. 멱등성 검증: 2회 연속 실행 시 변경 0 (신규 0, 갱신 0, 건너뜀 127)", async () => {
    const firstRun = await seedCatalogFromManifest({ dryRun: true, hasCredentials: false });
    expect(firstRun.newCount).toBe(118);
    expect(firstRun.updatedCount).toBe(9);

    const simulatedDbProducts = [
      ...firstRun.details.newProducts,
      ...firstRun.details.updatedProducts,
    ];

    const secondRun = await seedCatalogFromManifest({
      dryRun: true,
      hasCredentials: false,
      existingProducts: simulatedDbProducts,
    });

    expect(secondRun.newCount).toBe(0);
    expect(secondRun.updatedCount).toBe(0);
    expect(secondRun.skippedCount).toBe(127);
    expect(secondRun.totalVariants).toBe(476);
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

  it("4. 자격증명 없음 + apply → CATALOG_SEED_NO_CREDENTIALS throw", async () => {
    await expect(
      seedCatalogFromManifest({ dryRun: false, hasCredentials: false })
    ).rejects.toThrow(/CATALOG_SEED_NO_CREDENTIALS/);
  });

  it("5. 읽기 실패 + apply → throw (dry-run은 경고 후 fallback)", async () => {
    const mockFsReadError = {
      collection: () => ({
        get: async () => { throw new Error("Firestore read timeout"); },
      }),
    };

    const dryRes = await seedCatalogFromManifest({
      dryRun: true,
      hasCredentials: true,
      firestore: mockFsReadError,
    });
    expect(dryRes.existingSource).toBe("fallback");
    expect(dryRes.newCount).toBe(118);

    await expect(
      seedCatalogFromManifest({
        dryRun: false,
        hasCredentials: true,
        firestore: mockFsReadError,
      })
    ).rejects.toThrow("Failed to read existing products: Firestore read timeout");
  });

  it("6. 재조회 불일치 + apply → throw", async () => {
    let getCallCount = 0;
    const mockFsMismatch = {
      collection: (name: string) => ({
        get: async () => {
          getCallCount++;
          if (getCallCount === 1) return { empty: true, size: 0, docs: [] };
          return {
            empty: false,
            size: 50,
            docs: Array.from({ length: 50 }, (_, i) => ({
              id: `mf-mismatch-${i}`,
              data: () => ({ source: "manifest" }),
            })),
          };
        },
        doc: (id: string) => ({ id, path: `${name}/${id}` }),
      }),
      batch: () => ({
        set: () => {},
        update: () => {},
        commit: async () => {},
      }),
    };

    await expect(
      seedCatalogFromManifest({
        dryRun: false,
        hasCredentials: true,
        allowProd: true,
        firestore: mockFsMismatch,
      })
    ).rejects.toThrow("Verification failed: expected 127 manifest products, found 50");
  });

  it("7. apply 정상 쓰기 및 300건 분할 배치 + 재조회 검증 성공", async () => {
    let getCallCount = 0;
    let commitCount = 0;
    const mockFsSuccess = {
      collection: (name: string) => ({
        get: async () => {
          getCallCount++;
          if (getCallCount === 1) return { empty: true, size: 0, docs: [] };
          return {
            empty: false,
            size: 127,
            docs: Array.from({ length: 127 }, (_, i) => ({
              id: `mf-item-${i}`,
              data: () => ({ source: "manifest" }),
            })),
          };
        },
        doc: (id: string) => ({ id, path: `${name}/${id}` }),
      }),
      batch: () => ({
        set: () => {},
        update: () => {},
        commit: async () => { commitCount++; },
      }),
    };

    const res = await seedCatalogFromManifest({
      dryRun: false,
      hasCredentials: true,
      allowProd: true,
      firestore: mockFsSuccess,
    });

    expect(res.success).toBe(true);
    expect(res.verifiedCount).toEqual({ total: 127, manifest: 127 });
    expect(commitCount).toBeGreaterThanOrEqual(1);
  });

  it("8. emulatorHost 없음 + allowProd 없음 + dryRun:false → rejects.toThrow(/refusing/)", async () => {
    await expect(
      seedCatalogFromManifest({
        dryRun: false,
        hasCredentials: true,
        existingProducts: [],
      })
    ).rejects.toThrow(/refusing/);
  });

  it("9. 허용되지 않은 emulatorHost (10.0.0.1:8080) → throw /refusing/", async () => {
    expect(() => assertSeedTarget({ emulatorHost: "10.0.0.1:8080" })).toThrow(/refusing/);
    await expect(
      seedCatalogFromManifest({
        dryRun: false,
        hasCredentials: true,
        emulatorHost: "10.0.0.1:8080",
        existingProducts: [],
      })
    ).rejects.toThrow(/refusing/);
  });

  it("10. 사진 목록에 _bg 이미지가 있는 제품의 variants에 colorName '샌드 베이지'가 들어감", async () => {
    const res = await seedCatalogFromManifest({ dryRun: true, hasCredentials: false });
    const allProducts = [...res.details.newProducts, ...res.details.updatedProducts];
    const productsWithBg = allProducts.filter((p: any) =>
      p.variants?.some((v: any) => v.imageUrl?.includes("_bg") || v.thumbUrl?.includes("_bg"))
    );
    expect(productsWithBg.length).toBeGreaterThan(0);
    const sandBeigeVariants = productsWithBg.flatMap((p: any) => p.variants || []).filter((v: any) => v.colorName === "샌드 베이지");
    expect(sandBeigeVariants.length).toBeGreaterThan(0);
  });
});
