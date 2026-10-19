import type { StoreBanner, StoreBannerKind, StoreCategoryNode } from "@shared/storeTypes";
import {
  categorySlugRegex,
  imageUrlRegex,
  linkUrlRegex,
  youtubeUrlRegex,
} from "@shared/storeTypes";
import { STORE_SITE_TEXT } from "./storeSiteAdminTexts";

export interface CategoryFormData {
  id?: string;
  slug: string;
  name: string;
  parentId: string | null;
  visible: boolean;
  productCategories: string[];
  includeProductIds: string[];
  excludeProductIds: string[];
  bestProductIds?: string[];
}

export interface BannerFormData {
  id?: string;
  kind: StoreBannerKind;
  title: string;
  subtitle: string;
  imageUrl: string;
  mobileImageUrl: string;
  linkUrl: string;
  videoUrl: string;
  visible: boolean;
  startAt: string;
  endAt: string;
}

export function buildCategoryForm(node?: Partial<StoreCategoryNode> | null): CategoryFormData {
  return {
    id: node?.id,
    slug: node?.slug ?? "",
    name: node?.name ?? "",
    parentId: node?.parentId ?? null,
    visible: node?.visible ?? true,
    productCategories: node?.productCategories ? [...node.productCategories] : [],
    includeProductIds: node?.includeProductIds ? [...node.includeProductIds] : [],
    excludeProductIds: node?.excludeProductIds ? [...node.excludeProductIds] : [],
    bestProductIds: node?.bestProductIds ? [...node.bestProductIds] : [],
  };
}

export function validateCategoryForm(v: Partial<CategoryFormData>): {
  valid: boolean;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};
  const slug = (v.slug ?? "").trim();
  const name = (v.name ?? "").trim();

  if (!slug) {
    errors.slug = "slug를 입력하세요.";
  } else if (slug.length < 2 || slug.length > 40) {
    errors.slug = "slug는 2~40자여야 합니다.";
  } else if (!categorySlugRegex.test(slug)) {
    errors.slug = "slug는 영문 소문자, 숫자, 하이픈(-)만 가능합니다.";
  }

  if (!name) {
    errors.name = "이름을 입력하세요.";
  } else if (name.length > 20) {
    errors.name = "이름은 최대 20자까지 가능합니다.";
  }

  if (v.bestProductIds && v.bestProductIds.length > 5) {
    errors.bestProductIds = STORE_SITE_TEXT.bestProductsMaxFive;
  }
  if (v.bestProductIds && new Set(v.bestProductIds).size !== v.bestProductIds.length) {
    errors.bestProductIds = STORE_SITE_TEXT.bestProductsDuplicate;
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function moveInOrder(ids: string[], id: string, dir: "up" | "down"): string[] {
  const index = ids.indexOf(id);
  if (index === -1) return [...ids];
  const targetIndex = dir === "up" ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= ids.length) return [...ids];

  const next = [...ids];
  const temp = next[index];
  next[index] = next[targetIndex];
  next[targetIndex] = temp;
  return next;
}

export function bannerKindLabel(kind: StoreBannerKind): string {
  switch (kind) {
    case "hero":
      return STORE_SITE_TEXT.bannerKindHero;
    case "benefit":
      return STORE_SITE_TEXT.bannerKindBenefit;
    case "recommend":
      return STORE_SITE_TEXT.bannerKindRecommend;
    case "video":
      return STORE_SITE_TEXT.bannerKindVideo;
    case "gift":
      return STORE_SITE_TEXT.bannerKindGift;
    default:
      return kind;
  }
}

export function isBannerActive(
  b: { visible: boolean; startAt?: string | Date | null; endAt?: string | Date | null },
  now = new Date()
): boolean {
  if (!b.visible) return false;
  if (b.startAt) {
    const s = new Date(b.startAt);
    if (!isNaN(s.getTime()) && now.getTime() < s.getTime()) return false;
  }
  if (b.endAt) {
    const e = new Date(b.endAt);
    if (!isNaN(e.getTime()) && now.getTime() > e.getTime()) return false;
  }
  return true;
}

export function isoToKstLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = typeof (iso as any)?.toDate === "function" ? (iso as any).toDate() : new Date(iso);
  if (isNaN(d.getTime())) return "";
  const kst = new Date(d.getTime() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 16);
}

export function validateBannerForm(v: Partial<BannerFormData>): {
  valid: boolean;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};
  const title = (v.title ?? "").trim();
  const subtitle = (v.subtitle ?? "").trim();
  const imageUrl = (v.imageUrl ?? "").trim();
  const mobileImageUrl = (v.mobileImageUrl ?? "").trim();
  const linkUrl = (v.linkUrl ?? "").trim();
  const videoUrl = (v.videoUrl ?? "").trim();

  if (!title) {
    errors.title = "제목을 입력하세요.";
  } else if (title.length > 60) {
    errors.title = "제목은 최대 60자까지 가능합니다.";
  }

  if (subtitle && subtitle.length > 120) {
    errors.subtitle = "부제목은 최대 120자까지 가능합니다.";
  }

  if (!imageUrl) {
    errors.imageUrl = "PC 이미지를 입력하세요.";
  } else if (!imageUrlRegex.test(imageUrl)) {
    errors.imageUrl = "imageUrl은 https:// 또는 /assets/로 시작해야 합니다.";
  }

  if (mobileImageUrl && !imageUrlRegex.test(mobileImageUrl)) {
    errors.mobileImageUrl = "mobileImageUrl은 https:// 또는 /assets/로 시작해야 합니다.";
  }

  if (!linkUrl) {
    errors.linkUrl = "연결 URL을 입력하세요.";
  } else if (!linkUrlRegex.test(linkUrl)) {
    errors.linkUrl = "linkUrl은 / 또는 https://로 시작해야 합니다.";
  }

  if (v.kind === "video") {
    if (videoUrl && !youtubeUrlRegex.test(videoUrl)) {
      errors.videoUrl = "유효한 유튜브 주소(https://www.youtube.com/ 또는 https://youtu.be/)여야 합니다.";
    }
  } else if (videoUrl) {
    errors.videoUrl = "videoUrl은 kind가 video일 때만 입력할 수 있습니다.";
  }

  return { valid: Object.keys(errors).length === 0, errors };
}
