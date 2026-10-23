import { z } from "zod";
import { productPricingFieldsSchema } from "./db/productPricingSchema.js";
import { SIZE_SCALE_MIN, SIZE_SCALE_MAX } from "../shared/sceneAnchorTypes.js";

const ALLOWED_I18N_LANGS = new Set(["en", "ms", "th", "id", "vi", "zh", "ja"]);

export const productUpsertBaseSchema = z.object({
  id: z.string().min(1).max(96),
  expectedVersion: z.number().int().optional(),
  sceneId: z.string().min(1).max(64).optional(),
  name: z.string().min(1).max(160),
  category: z.string().min(1).max(96),
  model: z.string().min(1).max(160),
  manufacturerModelNumber: z.string().max(160).optional(),
  powerConsumption: z.string().max(96).optional(),
  powerValue: z.number().int().optional(),
  powerUnit: z.enum(["W", "kWh/월", "kWh/년"]).optional(),
  installationConditions: z.string().max(255).optional(),
  badge: z.enum(["추천", "베스트"]).optional(),
  image: z.string().min(1).max(1024).regex(/^(https:\/\/|\/assets\/|\/manus-storage\/)/, "image URL must start with https://, /assets/, or /manus-storage/"),
  specs: z.tuple([z.string(), z.string()]),
  description: z.string().max(2000).optional(),
  monthlyFee: z.number().int().min(0).max(99_999_999),
  rentalPlans: z.record(z.string().regex(/^\d{1,2}년$/), z.number().int().nonnegative()).refine((r) => Object.keys(r).length <= 12, "요금표는 12개까지").optional(),
  placementLabel: z.string().max(160).optional(),
  size: z.string().max(128).default("clamp(130px, 17vw, 260px)"),
  // 누끼 여백 편차 보정용 제품별 배율. 위치는 장면 앵커가 담당한다.
  sizeScale: z.number().min(SIZE_SCALE_MIN).max(SIZE_SCALE_MAX).optional(),
  tags: z.array(z.string().max(96)).optional(),
  visible: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
  positions: z.object({ desktop: z.object({ left: z.number(), top: z.number() }).optional(), tablet: z.object({ left: z.number(), top: z.number() }).optional(), mobile: z.object({ left: z.number(), top: z.number() }).optional() }).optional(),
  detailImages: z.array(z.string().url().startsWith("https://")).max(30).optional(),
  specsTable: z.array(z.object({ label: z.string().trim().min(1).max(40), value: z.string().trim().min(1).max(200) })).max(60).optional(),
  i18n: z
    .record(z.string().max(32), z.unknown())
    .refine((r) => Object.keys(r).length <= 30, { message: "i18n 언어 키는 30개 이하" })
    .refine(
      (r) => {
        try {
          return JSON.stringify(r).length <= 20000;
        } catch {
          return false;
        }
      },
      { message: "i18n 데이터 길이는 20,000자 이하" }
    )
    .optional()
    .transform((rec) => {
      if (!rec) return undefined;
      const out: Record<string, { name?: string; spec1?: string; spec2?: string }> = {};
      for (const [k, v] of Object.entries(rec)) {
        if (!ALLOWED_I18N_LANGS.has(k)) continue;
        if (!v || typeof v !== "object" || Array.isArray(v)) continue;
        const clean: { name?: string; spec1?: string; spec2?: string } = {};
        for (const f of ["name", "spec1", "spec2"] as const) {
          const val = (v as Record<string, unknown>)[f];
          if (typeof val === "string") {
            const trimmed = val.trim().slice(0, 500);
            if (trimmed.length > 0) clean[f] = trimmed;
          }
        }
        if (Object.keys(clean).length > 0) out[k] = clean;
      }
      return out;
    }),
}).merge(productPricingFieldsSchema).extend({
  dimensions: z.object({
    widthMm: z.number().int().positive().max(10000).optional(),
    heightMm: z.number().int().positive().max(10000).optional(),
    depthMm: z.number().int().positive().max(10000).optional(),
  }).strict().nullable().optional(),
});

export const productUpsertInput = Object.assign(
  productUpsertBaseSchema.refine(
    (data) => (data as any).status !== "active" || Boolean((data as any).priceTable?.cells && (data as any).priceTable.cells.length > 0),
    { message: "게시 상품은 가격 셀이 1개 이상 필요합니다" }
  ),
  { shape: productUpsertBaseSchema.shape }
);
