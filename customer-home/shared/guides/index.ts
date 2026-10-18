import { RENTAL_BASICS_GUIDE } from "./rentalBasics.js";
import { TOTAL_COST_GUIDE } from "./totalCost.js";
import { VISIT_VS_SELF_GUIDE } from "./visitVsSelf.js";
import { DIRECT_WATER_GUIDE } from "./directWaterGuide.js";
import { HOT_COLD_ICE_GUIDE } from "./hotColdIce.js";
import { CAPACITY_GUIDE } from "./capacity.js";
import { INSTALL_SPACE_GUIDE } from "./installSpace.js";
import { BEFORE_CONTRACT_GUIDE } from "./beforeContract.js";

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

// 게시 확정(published: true) 글만 추가, 초안은 _prod_batches/seo_guides_draft
export const ALL_GUIDES: readonly Guide[] = [
  RENTAL_BASICS_GUIDE,
  TOTAL_COST_GUIDE,
  VISIT_VS_SELF_GUIDE,
  DIRECT_WATER_GUIDE,
  HOT_COLD_ICE_GUIDE,
  CAPACITY_GUIDE,
  INSTALL_SPACE_GUIDE,
  BEFORE_CONTRACT_GUIDE,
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
