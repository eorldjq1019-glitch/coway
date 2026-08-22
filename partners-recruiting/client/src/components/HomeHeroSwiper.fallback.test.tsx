import { describe, expect, it } from "vitest";
import { buildHeroSlides, resolveHeroSlides } from "./HomeHeroSwiper";
import { resolveCareerScenarios } from "../pages/Home";

describe("Frontend content fallback resolution logic", () => {
  describe("resolveHeroSlides", () => {
    it("returns hardcoded fallback slides when data is undefined", () => {
      const result = resolveHeroSlides(undefined);
      const fallback = buildHeroSlides();
      expect(result).toEqual(fallback);
      expect(result.length).toBe(4);
    });

    it("returns hardcoded fallback slides when data is an empty array", () => {
      const result = resolveHeroSlides([]);
      const fallback = buildHeroSlides();
      expect(result).toEqual(fallback);
      expect(result.length).toBe(4);
    });

    it("maps DB hero slides to slide objects when data is provided", () => {
      const customData = [
        {
          imageUrl: "https://example.com/custom-1.jpg",
          alt: "Custom Alt 1",
          eyebrow: "Custom Eyebrow 1",
          headline: "Custom Headline 1",
        },
        {
          imageUrl: "https://example.com/custom-2.jpg",
          alt: "Custom Alt 2",
          eyebrow: "Custom Eyebrow 2",
          headline: "Custom Headline 2",
        },
      ];

      const result = resolveHeroSlides(customData);
      expect(result.length).toBe(2);
      expect(result[0]).toMatchObject({
        image: "https://example.com/custom-1.jpg",
        alt: "Custom Alt 1",
        eyebrow: "Custom Eyebrow 1",
        headline: "Custom Headline 1",
      });
      expect(result[1]).toMatchObject({
        image: "https://example.com/custom-2.jpg",
        alt: "Custom Alt 2",
        eyebrow: "Custom Eyebrow 2",
        headline: "Custom Headline 2",
      });
    });
  });

  describe("resolveCareerScenarios", () => {
    it("returns default scenarios when data is undefined", () => {
      const result = resolveCareerScenarios(undefined);
      expect(result.length).toBe(3);
      expect(result[0].cls).toBe("card-a");
    });

    it("returns default scenarios when data is an empty array", () => {
      const result = resolveCareerScenarios([]);
      expect(result.length).toBe(3);
      expect(result[0].cls).toBe("card-a");
    });

    it("maps DB career cards to scenario objects when data is provided", () => {
      const customCards = [
        {
          pretext: "Custom Pretext",
          title: "Custom Title",
          story: "Custom Story",
          tag: "Custom Tag",
          imageUrl: "https://example.com/card.jpg",
          alt: "Custom Card Alt",
        },
      ];

      const result = resolveCareerScenarios(customCards);
      expect(result.length).toBe(1);
      expect(result[0]).toEqual({
        cls: "card-a",
        pre: "Custom Pretext",
        title: "Custom Title",
        story: "Custom Story",
        tag: "Custom Tag",
        image: "https://example.com/card.jpg",
        alt: "Custom Card Alt",
      });
    });
  });
});
