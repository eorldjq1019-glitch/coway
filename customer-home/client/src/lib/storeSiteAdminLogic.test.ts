import { describe, it, expect } from "vitest";
import {
  buildCategoryForm,
  validateCategoryForm,
  moveInOrder,
  bannerKindLabel,
  isBannerActive,
  validateBannerForm,
  isoToKstLocal,
} from "./storeSiteAdminLogic";
import { toKstIso } from "./publicationText";

describe("storeSiteAdminLogic", () => {
  it("buildCategoryForm default and with node", () => {
    const empty = buildCategoryForm(null);
    expect(empty.slug).toBe("");
    expect(empty.visible).toBe(true);
    expect(empty.productCategories).toEqual([]);
    expect(empty.bestProductIds).toEqual([]);

    const filled = buildCategoryForm({
      id: "cat-1",
      slug: "water-purifier",
      name: "정수기",
      parentId: null,
      visible: false,
      productCategories: ["water"],
      includeProductIds: ["P1"],
      excludeProductIds: ["P2"],
      bestProductIds: ["P1", "P3"],
    } as any);
    expect(filled.id).toBe("cat-1");
    expect(filled.slug).toBe("water-purifier");
    expect(filled.visible).toBe(false);
    expect(filled.includeProductIds).toEqual(["P1"]);
    expect(filled.bestProductIds).toEqual(["P1", "P3"]);
  });

  it("validateCategoryForm validates slug and name bounds and bestProductIds", () => {
    expect(validateCategoryForm({ slug: "ab", name: "정수기" }).valid).toBe(true);
    expect(validateCategoryForm({ slug: "a", name: "정수기" }).valid).toBe(false);
    expect(validateCategoryForm({ slug: "a".repeat(41), name: "정수기" }).valid).toBe(false);
    expect(validateCategoryForm({ slug: "Water", name: "정수기" }).valid).toBe(false); // 대문자 불가
    expect(validateCategoryForm({ slug: "water-2026", name: "정수기" }).valid).toBe(true);
    expect(validateCategoryForm({ slug: "water", name: "" }).valid).toBe(false);
    expect(validateCategoryForm({ slug: "water", name: "가".repeat(21) }).valid).toBe(false);
    expect(validateCategoryForm({ slug: "water", name: "가".repeat(20) }).valid).toBe(true);

    // bestProductIds 5개 초과 및 중복 검증
    expect(validateCategoryForm({ slug: "water", name: "정수기", bestProductIds: ["1", "2", "3", "4", "5"] }).valid).toBe(true);
    const overFive = validateCategoryForm({ slug: "water", name: "정수기", bestProductIds: ["1", "2", "3", "4", "5", "6"] });
    expect(overFive.valid).toBe(false);
    expect(overFive.errors.bestProductIds).toBeDefined();

    const dup = validateCategoryForm({ slug: "water", name: "정수기", bestProductIds: ["1", "2", "1"] });
    expect(dup.valid).toBe(false);
    expect(dup.errors.bestProductIds).toBeDefined();
  });

  it("moveInOrder reorders items correctly", () => {
    const ids = ["A", "B", "C"];
    expect(moveInOrder(ids, "B", "up")).toEqual(["B", "A", "C"]);
    expect(moveInOrder(ids, "B", "down")).toEqual(["A", "C", "B"]);
    expect(moveInOrder(ids, "A", "up")).toEqual(["A", "B", "C"]);
    expect(moveInOrder(ids, "C", "down")).toEqual(["A", "B", "C"]);
    expect(moveInOrder(ids, "X", "up")).toEqual(["A", "B", "C"]);
  });

  it("bannerKindLabel returns proper labels for 5 kinds", () => {
    expect(bannerKindLabel("hero")).toBe("메인 배너");
    expect(bannerKindLabel("benefit")).toBe("이달의 혜택");
    expect(bannerKindLabel("recommend")).toBe("추천 기획");
    expect(bannerKindLabel("video")).toBe("영상");
    expect(bannerKindLabel("gift")).toBe("사은품");
  });

  it("isBannerActive handles visibility and date windows", () => {
    const now = new Date("2026-10-15T12:00:00Z");
    expect(isBannerActive({ visible: false }, now)).toBe(false);
    expect(isBannerActive({ visible: true }, now)).toBe(true);

    expect(
      isBannerActive(
        {
          visible: true,
          startAt: "2026-10-10T00:00:00Z",
          endAt: "2026-10-20T00:00:00Z",
        },
        now
      )
    ).toBe(true);

    expect(
      isBannerActive(
        {
          visible: true,
          startAt: "2026-10-16T00:00:00Z",
        },
        now
      )
    ).toBe(false);

    expect(
      isBannerActive(
        {
          visible: true,
          endAt: "2026-10-14T00:00:00Z",
        },
        now
      )
    ).toBe(false);
  });

  it("validateBannerForm validates image, video, link URLs", () => {
    const base = {
      kind: "hero" as const,
      title: "가을 프로모션",
      imageUrl: "https://cdn.coway.com/hero.jpg",
      linkUrl: "/store/water",
      visible: true,
    };
    expect(validateBannerForm(base).valid).toBe(true);
    expect(validateBannerForm({ ...base, title: "" }).valid).toBe(false);
    expect(validateBannerForm({ ...base, imageUrl: "http://insecure.com/a.jpg" }).valid).toBe(false);
    expect(validateBannerForm({ ...base, imageUrl: "/assets/banner.webp" }).valid).toBe(true);
    expect(validateBannerForm({ ...base, linkUrl: "javascript:alert(1)" }).valid).toBe(false);

    // videoUrl constraints
    expect(
      validateBannerForm({
        ...base,
        kind: "video",
        videoUrl: "https://www.youtube.com/watch?v=xyz",
      }).valid
    ).toBe(true);

    expect(
      validateBannerForm({
        ...base,
        kind: "video",
        videoUrl: "https://vimeo.com/xyz",
      }).valid
    ).toBe(false);

    expect(
      validateBannerForm({
        ...base,
        kind: "hero",
        videoUrl: "https://www.youtube.com/watch?v=xyz",
      }).valid
    ).toBe(false);
  });

  it("isoToKstLocal formats ISO to KST local string and supports roundtrip with toKstIso", () => {
    expect(isoToKstLocal("2026-10-20T00:30:00.000Z")).toBe("2026-10-20T09:30");
    expect(isoToKstLocal(null)).toBe("");
    expect(isoToKstLocal("")).toBe("");
    expect(isoToKstLocal("abc")).toBe("");

    const x = "2026-10-20T00:30:00.000Z";
    expect(toKstIso(isoToKstLocal(x))).toBe(x);
  });
});
