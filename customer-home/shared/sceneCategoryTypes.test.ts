import { describe, it, expect } from "vitest";
import { sceneCategorySchema, mergeCategories, hasBackground } from "./sceneCategoryTypes";

describe("sceneCategoryTypes", () => {
  it("슬러그 형식 검증 (대문자·공백 거절)", () => {
    expect(() =>
      sceneCategorySchema.parse({
        slug: "Purifier",
        label: "정수기",
        order: 1,
        active: true,
      })
    ).toThrow();

    expect(() =>
      sceneCategorySchema.parse({
        slug: "purifier stand",
        label: "스탠드",
        order: 1,
        active: true,
      })
    ).toThrow();

    expect(() =>
      sceneCategorySchema.parse({
        slug: "123purifier",
        label: "숫자시작",
        order: 1,
        active: true,
      })
    ).toThrow();

    const valid = sceneCategorySchema.parse({
      slug: "purifier-stand",
      label: "스탠드 정수기",
      order: 1,
      active: true,
    });
    expect(valid.slug).toBe("purifier-stand");
  });

  it("mergeCategories: DB에 없는 코드 카테고리도 결과에 포함된다", () => {
    const codeSlugs = ["purifier", "air", "bidet"];
    const dbRows = [
      { slug: "purifier", label: "정수기(DB)", order: 10, active: true },
    ];

    const merged = mergeCategories(codeSlugs, dbRows);
    const slugs = merged.map((c) => c.slug);
    expect(slugs).toContain("purifier");
    expect(slugs).toContain("air");
    expect(slugs).toContain("bidet");
  });

  it("mergeCategories: DB 라벨이 코드 라벨을 덮어쓴다", () => {
    const codeSlugs = [{ slug: "purifier", label: "기본 정수기", order: 10 }];
    const dbRows = [
      { slug: "purifier", label: "프리미엄 정수기(DB)", order: 5, active: true },
    ];

    const merged = mergeCategories(codeSlugs, dbRows);
    const found = merged.find((c) => c.slug === "purifier");
    expect(found?.label).toBe("프리미엄 정수기(DB)");
    expect(found?.order).toBe(5);
  });

  it("hasBackground: 배경 없는 슬러그를 잡아낸다", () => {
    const validKeys = new Set(["studio-purifier", "apt84-purifier"]);

    expect(hasBackground("studio", "purifier", validKeys)).toBe(true);
    expect(hasBackground("tworoom", "purifier", validKeys)).toBe(false);
    expect(hasBackground("apt84", "unknown-slug", validKeys)).toBe(false);

    const checkRecord = hasBackground(["studio", "tworoom", "apt84"], "unknown-slug", validKeys);
    expect(checkRecord.studio).toBe(false);
    expect(checkRecord.tworoom).toBe(false);
    expect(checkRecord.apt84).toBe(false);
  });

  it("라벨 길이 상한 (30자) 초과 거절", () => {
    expect(() =>
      sceneCategorySchema.parse({
        slug: "purifier",
        label: "가".repeat(31),
        order: 1,
        active: true,
      })
    ).toThrow();

    const valid = sceneCategorySchema.parse({
      slug: "purifier",
      label: "가".repeat(30),
      order: 1,
      active: true,
    });
    expect(valid.label).toHaveLength(30);
  });
});
