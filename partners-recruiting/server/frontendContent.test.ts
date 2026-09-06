import { describe, expect, it, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";

const mockGet = vi.fn();
const mockWhere = vi.fn(() => ({ get: mockGet }));
const mockCollection = vi.fn(() => ({ where: mockWhere }));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => mockCollection(name),
  },
}));

import { listPublicHeroSlides, listPublicCareerCards } from "./db/frontendContent.js";
import { appRouter } from "./routers.js";

describe("frontendContent public queries and tRPC fallback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("listPublicHeroSlides", () => {
    it("returns enabled hero slides sorted by order ascending", async () => {
      mockGet.mockResolvedValueOnce({
        docs: [
          {
            id: "slide-2",
            data: () => ({
              imageUrl: "https://example.com/slide2.jpg",
              alt: "Slide 2",
              eyebrow: "Eyebrow 2",
              headline: "Headline 2",
              order: 2,
              enabled: true,
            }),
          },
          {
            id: "slide-1",
            data: () => ({
              imageUrl: "https://example.com/slide1.jpg",
              alt: "Slide 1",
              eyebrow: "Eyebrow 1",
              headline: "Headline 1",
              order: 1,
              enabled: true,
            }),
          },
        ],
      });

      const slides = await listPublicHeroSlides();

      expect(mockCollection).toHaveBeenCalledWith("partnerHeroSlides");
      expect(mockWhere).toHaveBeenCalledWith("enabled", "==", true);
      expect(slides).toEqual([
        {
          id: "slide-1",
          imageUrl: "https://example.com/slide1.jpg",
          alt: "Slide 1",
          eyebrow: "Eyebrow 1",
          headline: "Headline 1",
          order: 1,
          enabled: true,
        },
        {
          id: "slide-2",
          imageUrl: "https://example.com/slide2.jpg",
          alt: "Slide 2",
          eyebrow: "Eyebrow 2",
          headline: "Headline 2",
          order: 2,
          enabled: true,
        },
      ]);
    });
  });

  describe("listPublicCareerCards", () => {
    it("returns enabled career cards sorted by order ascending", async () => {
      mockGet.mockResolvedValueOnce({
        docs: [
          {
            id: "card-2",
            data: () => ({
              imageUrl: "https://example.com/card2.jpg",
              alt: "Card 2",
              pretext: "Pre 2",
              title: "Title 2",
              story: "Story 2",
              tag: "Tag 2",
              order: 10,
              enabled: true,
            }),
          },
          {
            id: "card-1",
            data: () => ({
              imageUrl: "https://example.com/card1.jpg",
              alt: "Card 1",
              pretext: "Pre 1",
              title: "Title 1",
              story: "Story 1",
              tag: "Tag 1",
              order: 5,
              enabled: true,
            }),
          },
        ],
      });

      const cards = await listPublicCareerCards();

      expect(mockCollection).toHaveBeenCalledWith("partnerCareerCards");
      expect(mockWhere).toHaveBeenCalledWith("enabled", "==", true);
      expect(cards).toEqual([
        {
          id: "card-1",
          imageUrl: "https://example.com/card1.jpg",
          alt: "Card 1",
          pretext: "Pre 1",
          title: "Title 1",
          story: "Story 1",
          tag: "Tag 1",
          order: 5,
          enabled: true,
        },
        {
          id: "card-2",
          imageUrl: "https://example.com/card2.jpg",
          alt: "Card 2",
          pretext: "Pre 2",
          title: "Title 2",
          story: "Story 2",
          tag: "Tag 2",
          order: 10,
          enabled: true,
        },
      ]);
    });
  });

  describe("tRPC public.heroSlides & public.careerCards error handling", () => {
    it("throws TRPCError when listPublicHeroSlides throws error", async () => {
      mockGet.mockRejectedValueOnce(new Error("Firestore error"));

      const caller = appRouter.createCaller({});
      await expect(caller.public.heroSlides()).rejects.toThrow(TRPCError);
    });

    it("throws TRPCError when listPublicCareerCards throws error", async () => {
      mockGet.mockRejectedValueOnce(new Error("Firestore error"));

      const caller = appRouter.createCaller({});
      await expect(caller.public.careerCards()).rejects.toThrow(TRPCError);
    });
  });
});
