// @vitest-environment jsdom
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildHeroSlides, HomeHeroSwiper, resolveHeroSlides } from "./HomeHeroSwiper";
import { resolveCareerScenarios } from "../pages/Home";

vi.mock("embla-carousel-react", () => ({
  default: () => [vi.fn(), { selectedScrollSnap: () => 0, on: vi.fn(), off: vi.fn() }],
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    public: {
      heroSlides: {
        useQuery: () => ({ data: undefined, isLoading: false }),
      },
    },
  },
}));

afterEach(() => {
  cleanup();
});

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

  describe("수치 없음 → stat 미렌더", () => {
    it("수치 설정이 없으면 slide1의 statLine이 빈 문자열이며 .hero-slide-stat이 렌더되지 않는다", () => {
      const slides = buildHeroSlides({});
      expect(slides[0].statLine).toBe("");

      const { container } = render(<HomeHeroSwiper config={{}} />);
      const firstSlide = container.querySelector(".hero-swiper-slide");
      expect(firstSlide).not.toBeNull();
      expect(firstSlide?.querySelector(".hero-slide-stat")).toBeNull();
    });

    it("수치 설정이 제공되면 .hero-slide-stat이 정상 렌더된다", () => {
      const slidesWithConfig = buildHeroSlides({
        heroTopEarning: "8,500,000",
        heroAvgEarning: "1,200,000",
      });
      expect(slidesWithConfig[0].statLine).toContain("8,500,000");

      const { container } = render(
        <HomeHeroSwiper
          config={{
            heroTopEarning: "8,500,000",
            heroAvgEarning: "1,200,000",
          }}
        />
      );
      const firstSlide = container.querySelector(".hero-swiper-slide");
      const statElem = firstSlide?.querySelector(".hero-slide-stat");
      expect(statElem).not.toBeNull();
      expect(statElem?.textContent).toContain("8,500,000");
    });
  });
});
