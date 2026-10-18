import { describe, it, expect } from "vitest";
import { ALL_GUIDES, getPublishedGuides, getPublishedGuide, type Guide } from "./index.js";

describe("guides registry (등록부 무결성 검증)", () => {
  it("ALL_GUIDES의 모든 글은 published === true (초안/미게시 글 코드 등록 절대 금지)", () => {
    for (const guide of ALL_GUIDES) {
      expect(guide.published).toBe(true);
    }
  });

  it("초안(published: false)이 등록부에 포함될 경우 감지 검증", () => {
    const draftSample: Guide = {
      slug: "test-draft",
      title: "테스트 초안",
      description: "설명",
      published: false,
      publishedAt: "2026-10-19",
      updatedAt: "2026-10-19T00:00:00.000Z",
      author: "코웨이 공식대리점",
      reviewer: "코웨이 공식대리점",
      sources: [],
      bodyMd: "내용",
      faq: [],
      relatedCategorySlugs: [],
      relatedProductIds: [],
    };
    const testRegistry = [...ALL_GUIDES, draftSample];
    const hasUnpublished = testRegistry.some((g) => g.published !== true);
    expect(hasUnpublished).toBe(true);
  });

  it("ALL_GUIDES의 slug 중복이 없고 소문자, 숫자, 하이픈으로만 구성됨", () => {
    const slugSet = new Set<string>();
    const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

    for (const guide of ALL_GUIDES) {
      expect(slugSet.has(guide.slug), `중복 slug 발견: ${guide.slug}`).toBe(false);
      slugSet.add(guide.slug);
      expect(guide.slug).toMatch(slugRegex);
    }
  });

  it("getPublishedGuides 및 getPublishedGuide 기본 동작 검증", () => {
    const published = getPublishedGuides();
    expect(Array.isArray(published)).toBe(true);
    for (const guide of published) {
      expect(guide.published).toBe(true);
      expect(getPublishedGuide(guide.slug)).toEqual(guide);
    }
    expect(getPublishedGuide("non-existent-slug-404")).toBeNull();
  });
});
