import { RENTAL_VS_BUY_GUIDE } from "./rentalVsBuy.js";

export interface GuideSource {
  label: string;
  url: string;
}

export interface GuideFaq {
  q: string;
  a: string;
}

export interface Guide {
  slug: string;
  title: string;
  description: string;
  published: boolean;
  publishedAt: string; // YYYY-MM-DD
  updatedAt: string;
  author: "코웨이 공식대리점";
  reviewer: "코웨이 공식대리점";
  sources: GuideSource[];
  bodyMd: string;
  faq: GuideFaq[];
  relatedCategorySlugs: string[];
  relatedProductIds: string[];
}

export const ALL_GUIDES: readonly Guide[] = [
  RENTAL_VS_BUY_GUIDE,
];

export function getPublishedGuides(): Guide[] {
  return ALL_GUIDES.filter((g) => g.published).sort((a, b) =>
    b.publishedAt.localeCompare(a.publishedAt)
  );
}

export function getPublishedGuide(slug: string): Guide | null {
  const published = getPublishedGuides();
  const match = published.find((g) => g.slug === slug);
  return match ?? null;
}
