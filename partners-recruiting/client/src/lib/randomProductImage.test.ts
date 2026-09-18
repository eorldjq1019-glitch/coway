import { describe, it, expect, beforeEach } from "vitest";
import { pickHeroProductImages, CATEGORY_FAMILY } from "./randomProductImage";

describe("randomProductImage (Hero Products Selection)", () => {
  beforeEach(() => {
    if (typeof window !== "undefined" && window.sessionStorage) {
      window.sessionStorage.clear();
    }
  });

  it("동일한 시드가 주어지면 결정론적으로 동일한 결과를 반환한다 (시드 결정성)", () => {
    const run1 = pickHeroProductImages(4, { seed: 12345, skipSessionStorage: true });
    const run2 = pickHeroProductImages(4, { seed: 12345, skipSessionStorage: true });

    expect(run1).toHaveLength(4);
    expect(run2).toHaveLength(4);
    for (let i = 0; i < 4; i++) {
      expect(run1[i]?.category).toBe(run2[i]?.category);
      expect(run1[i]?.imageUrl).toBe(run2[i]?.imageUrl);
    }
  });

  it("선택된 카테고리들 사이에 중복이 없다 (카테고리 중복 없음)", () => {
    const items = pickHeroProductImages(4, { seed: "test-seed-dup", skipSessionStorage: true });
    const categories = items.map((i) => i.category);
    const unique = new Set(categories);
    expect(unique.size).toBe(categories.length);
  });

  it("직전 로드에서 나온 카테고리를 제외하고 뽑는다 (직전 카테고리 제외)", () => {
    if (typeof window !== "undefined" && window.sessionStorage) {
      const priorCats = ["purifier", "air", "bidet", "mattress"];
      window.sessionStorage.setItem("partners.heroLastCategories", JSON.stringify(priorCats));

      const items = pickHeroProductImages(4, { seed: 9999 });
      for (const item of items) {
        expect(priorCats.includes(item.category)).toBe(false);
      }
    }
  });

  it("후보가 부족하면 직전 카테고리 제외를 해제하여 요청 개수를 채운다 (후보 부족 시 제외 해제)", () => {
    // 15개 중 14개를 제외하면 남은 1개만으로는 4개를 채울 수 없으므로 해제되어 4개 반환
    const manyExcluded = [
      "purifier", "air", "bidet", "mattress", "softener",
      "massage", "onebody", "style", "food-waste", "induction",
      "humidifier", "dehumidifier", "aircon", "bed-frame"
    ];
    const items = pickHeroProductImages(4, {
      seed: "fallback-test",
      excludeCategories: manyExcluded,
      skipSessionStorage: true,
    });
    expect(items).toHaveLength(4);
  });

  it("기본 이미지 목록에 _bg 파일이 포함되지 않는다", () => {
    const items = pickHeroProductImages(6, { seed: "clean-no-bg", skipSessionStorage: true });
    for (const item of items) {
      if (!item.isFallback) {
        expect(item.imageUrl.includes("_bg")).toBe(false);
      }
    }
  });

  it("FALLBACK_HERO_ITEMS 및 결과에 og-partners.png가 포함되지 않는다", () => {
    const items = pickHeroProductImages(6, { seed: "no-og-partners", skipSessionStorage: true });
    for (const item of items) {
      expect(item.imageUrl).not.toContain("og-partners.png");
    }
  });

  it("seed 0~50 전부에서 결과 4개의 family 가 서로 다르다 (제품군 다양성)", () => {
    for (let seed = 0; seed <= 50; seed++) {
      const items = pickHeroProductImages(4, { seed, skipSessionStorage: true });
      expect(items).toHaveLength(4);
      const families = items.map((i) => CATEGORY_FAMILY[i.category] ?? i.category);
      const uniqueFamilies = new Set(families);
      expect(uniqueFamilies.size).toBe(4);
    }
  });

  it("mattress·onebody·bed-frame 이 한 결과에 둘 이상 같이 나오지 않는다 (침구류 중복 방지)", () => {
    const sleepCats = ["mattress", "onebody", "bed-frame"];
    for (let seed = 0; seed <= 50; seed++) {
      const items = pickHeroProductImages(4, { seed, skipSessionStorage: true });
      const sleepCount = items.filter((i) => sleepCats.includes(i.category)).length;
      expect(sleepCount).toBeLessThanOrEqual(1);
    }
  });
});
