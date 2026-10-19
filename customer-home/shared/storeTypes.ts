import { z } from "zod";
import type { PriceTable } from "./pricing.js";

export type ProductTypeOption = {
  typeLabel: string | null;
  variantModelCodes: string[];
  officialModelCodes: string[];
  priceTable: PriceTable;
};

export type ProductManual = {
  title: string;
  url: string;
};

export const BANNER_KINDS = ["hero", "benefit", "recommend", "video", "gift"] as const;
export type StoreBannerKind = (typeof BANNER_KINDS)[number];

export type StoreCategory = {
  id: string;
  slug: string;
  name: string;
  parentId: string | null;
  order: number;
  visible: boolean;
  productCategories: string[];
  includeProductIds: string[];
  excludeProductIds: string[];
  bestProductIds?: string[];
  createdAt?: string | Date;
  updatedAt?: string | Date;
  productIds?: string[];
};

export type StoreCategoryNode = StoreCategory & {
  children: StoreCategoryNode[];
};

export type StoreBanner = {
  id: string;
  kind: StoreBannerKind;
  title: string;
  subtitle?: string | null;
  imageUrl: string;
  mobileImageUrl?: string | null;
  linkUrl: string;
  videoUrl?: string | null;
  order: number;
  visible: boolean;
  startAt?: string | Date | null;
  endAt?: string | Date | null;
  createdAt?: string | Date;
  updatedAt?: string | Date;
};

export type StoreReview = {
  id: string;
  productCategory: string;
  productId?: string | null;
  rating: number;
  authorMasked: string;
  body: string;
  imageUrl?: string | null;
  isSample: boolean;
  visible: boolean;
  createdAt: string | Date;
  source?: "own" | "coway.com";
  sourceUrl?: string | null;
  title?: string | null;
  option?: string | null;
  moderation?: "pending" | "approved" | "hidden";
};

export const categorySlugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const imageUrlRegex = /^(https:\/\/|\/assets\/)/;
export const linkUrlRegex = /^(\/|https:\/\/)/;
export const youtubeUrlRegex = /^(https:\/\/www\.youtube\.com\/|https:\/\/youtu\.be\/)/;

export const categoryUpsertSchema = z.object({
  id: z.string().optional(),
  slug: z
    .string()
    .min(2, "slug는 최소 2자 이상이어야 합니다.")
    .max(40, "slug는 최대 40자까지 가능합니다.")
    .regex(categorySlugRegex, "slug는 영소문자, 숫자, 하이픈(-)만 사용할 수 있습니다."),
  name: z.string().min(1, "이름을 입력하세요.").max(20, "이름은 최대 20자까지 가능합니다."),
  parentId: z.string().nullable().optional(),
  visible: z.boolean().optional(),
  productCategories: z.array(z.string()).default([]),
  includeProductIds: z.array(z.string()).default([]),
  excludeProductIds: z.array(z.string()).default([]),
  bestProductIds: z.array(z.string().regex(/^[A-Za-z0-9_-]{1,64}$/)).max(5).optional(),
});

export const categoryReorderSchema = z.object({
  parentId: z.string().nullable(),
  orderedIds: z.array(z.string()),
});

export const bannerKindSchema = z.enum(BANNER_KINDS);

export const bannerUpsertSchema = z
  .object({
    id: z.string().optional(),
    kind: bannerKindSchema,
    title: z.string().min(1, "제목을 입력하세요.").max(60, "제목은 최대 60자까지 가능합니다."),
    subtitle: z.string().max(120, "부제목은 최대 120자까지 가능합니다.").nullable().optional(),
    imageUrl: z.string().regex(imageUrlRegex, "imageUrl은 https:// 또는 /assets/로 시작해야 합니다."),
    mobileImageUrl: z
      .string()
      .regex(imageUrlRegex, "mobileImageUrl은 https:// 또는 /assets/로 시작해야 합니다.")
      .nullable()
      .optional(),
    linkUrl: z.string().regex(linkUrlRegex, "linkUrl은 / 또는 https://로 시작해야 합니다."),
    videoUrl: z
      .string()
      .regex(youtubeUrlRegex, "유효한 유튜브 주소(https://www.youtube.com/ 또는 https://youtu.be/)여야 합니다.")
      .nullable()
      .optional(),
    visible: z.boolean().optional(),
    startAt: z.string().nullable().optional(),
    endAt: z.string().nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.videoUrl && data.kind !== "video") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "videoUrl은 kind가 video일 때만 입력할 수 있습니다.",
        path: ["videoUrl"],
      });
    }
  });

export const bannerReorderSchema = z.object({
  kind: bannerKindSchema,
  orderedIds: z.array(z.string()),
});

export const reviewQuerySchema = z.object({
  category: z.string().optional(),
  productId: z.string().max(96).optional(),
  cursor: z
    .object({
      createdAt: z.string(),
      id: z.string(),
    })
    .optional(),
});

export const reviewSubmitSchema = z.object({
  requestId: z.string().uuid().optional(),
  productId: z.string().min(1).max(96),
  rating: z.number().int().min(1).max(5),
  authorName: z.string().trim().min(1).max(20),
  title: z.string().trim().max(40).optional(),
  body: z.string().trim().min(20).max(1000),
  option: z.string().trim().max(60).optional(),
  consent: z.literal(true),
  website: z.string().optional(),
});

export const reviewModerateSchema = z.object({
  id: z.string().min(1).max(128),
  action: z.enum(["approve", "hide", "show"]),
});
