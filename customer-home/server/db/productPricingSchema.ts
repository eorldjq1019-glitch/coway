import { z } from "zod";
import {
  PriceTableSchema,
  PromotionSchema,
  VariantSchema,
  HousingIdSchema,
} from "../../shared/pricing.js";

export const ProductDimensionsSchema = z
  .object({
    widthMm: z.number().positive("가로는 양수여야 합니다.").optional(),
    heightMm: z.number().positive("세로는 양수여야 합니다.").optional(),
    depthMm: z.number().positive("깊이는 양수여야 합니다.").optional(),
  })
  .optional();

export const ProductVariantsSchema = z
  .array(
    VariantSchema.transform((v) => ({
      ...v,
      aliases: (v.aliases || []).map((a) => a.toLowerCase().trim()),
    }))
  )
  .refine(
    (variants) => {
      if (!variants || variants.length === 0) return true;
      const defaults = variants.filter((v) => v.isDefault);
      return defaults.length === 1;
    },
    { message: "variants는 isDefault가 정확히 1개여야 합니다." }
  )
  .refine(
    (variants) => {
      if (!variants || variants.length === 0) return true;
      const defaultVariant = variants.find((v) => v.isDefault);
      if (defaultVariant && defaultVariant.status === "discontinued") {
        return false;
      }
      return true;
    },
    { message: "discontinued(단종) 상태인 색상은 기본(default) 색상으로 지정할 수 없습니다." }
  );

export const ProductSceneImagesSchema = z
  .record(z.string(), z.record(HousingIdSchema, z.string()))
  .optional();

export const PriceTableCellKrwSchema = z.object({
  monthlyFee: z
    .number({ message: "렌탈료는 숫자여야 합니다" })
    .int("렌탈료는 정수여야 합니다")
    .min(0, "렌탈료는 0원 이상이어야 합니다")
    .max(99_999_999, "렌탈료는 99,999,999원 이하여야 합니다"),
});

export const PriceTableKrwSchema = PriceTableSchema.extend({
  cells: z.record(z.string(), PriceTableCellKrwSchema),
});

export const productPricingFieldsSchema = z.object({
  priceTable: PriceTableKrwSchema.optional(),
  promotions: z.array(PromotionSchema).optional(),
  variants: ProductVariantsSchema.optional(),
  sceneImages: ProductSceneImagesSchema.optional(),
  dimensions: ProductDimensionsSchema,
});

export function validateProductPricingInput(data: unknown) {
  return productPricingFieldsSchema.parse(data);
}
