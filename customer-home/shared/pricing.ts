import { z } from "zod";

export const TermMonthsSchema = z.union([
  z.literal(36),
  z.literal(60),
  z.literal(72),
  z.literal(84),
  z.literal(108),
]);
export type TermMonths = z.infer<typeof TermMonthsSchema>;

export const CareTypeSchema = z.enum(["visit", "self"]);
export type CareType = z.infer<typeof CareTypeSchema>;

export const ChannelSchema = z.enum(["general", "special"]);
export type Channel = z.infer<typeof ChannelSchema>;

export const CareTypeConfigSchema = z.object({
  type: CareTypeSchema,
  cycleMonths: z.number(),
  label: z.string(),
});
export type CareTypeConfig = z.infer<typeof CareTypeConfigSchema>;

export const PriceTableCellSchema = z.object({
  monthlyFee: z.number(),
  listFee: z.number().optional(),
  promoFee: z.number().optional(),
  promoMonths: z.number().int().optional(),
});
export type PriceTableCell = z.infer<typeof PriceTableCellSchema>;

export const PriceTableSchema = z.object({
  terms: z.array(TermMonthsSchema),
  careTypes: z.array(CareTypeConfigSchema),
  cells: z.record(z.string(), PriceTableCellSchema),
  autoDebitIncluded: z.boolean().default(false),
  version: z.number().default(1),
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  updatedAt: z.string().optional(),
  updatedBy: z.string().optional(),
});
export type PriceTable = z.infer<typeof PriceTableSchema>;

export const PromotionKindSchema = z.enum([
  "halfPriceMonths",
  "flatDiscountMonths",
  "registrationWaived",
  "installWaived",
  "firstPurchaseDiscount",
  "bundleDiscount",
]);
export type PromotionKind = z.infer<typeof PromotionKindSchema>;

export const PromotionSchema = z.object({
  id: z.string(),
  label: z.string(),
  kind: PromotionKindSchema,
  months: z.number().optional(),
  amount: z.number().optional(),
  percent: z.number().optional(),
  minQuantity: z.number().optional(),
  terms: z.array(TermMonthsSchema),
  channels: z.array(ChannelSchema),
  from: z.string(),
  to: z.string(),
});
export type Promotion = z.infer<typeof PromotionSchema>;

export const VariantStatusSchema = z.enum(["active", "soldout", "discontinued"]);
export type VariantStatus = z.infer<typeof VariantStatusSchema>;

/**
 * 변형이 무엇으로 갈리는지. 색상뿐 아니라 사이즈·용량으로 갈리는 제품이 있다.
 * 매트리스는 색상이 아니라 침대 사이즈로 갈리는데 구분이 없어 전부 "기본"으로 보였다.
 */
export const VariantKindSchema = z.enum(["color", "size", "capacity"]);
export type VariantKind = z.infer<typeof VariantKindSchema>;

export const VariantSchema = z.object({
  id: z.string(),
  /** 구분에 따른 이름. 예전 데이터 호환을 위해 필드 이름은 colorName 그대로 둔다. */
  colorName: z.string(),
  variantKind: VariantKindSchema.default("color"),
  aliases: z.array(z.string()).default([]),
  productImage: z.string(),
  status: VariantStatusSchema.default("active"),
  isDefault: z.boolean().default(false),
});
export type Variant = z.infer<typeof VariantSchema>;

const isValidYmd = (s: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};

export const SpecialCodeSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9_-]{2,32}$/),
    label: z.string().trim().min(1).max(40),
    channel: z.literal("special"),
    validFrom: z.string().refine(isValidYmd),
    validTo: z.string().refine(isValidYmd),
    active: z.boolean().default(true),
  })
  .refine((d) => d.validFrom <= d.validTo, { path: ["validTo"] });
export type SpecialCode = z.infer<typeof SpecialCodeSchema>;

export const HousingIdSchema = z.enum(["studio", "tworoom", "apt84"]);
export type HousingId = z.infer<typeof HousingIdSchema>;

export type SceneImages = Record<string, Partial<Record<HousingId, string>>>;

export const CardTierSchema = z.object({
  minSpend: z.number(),
  discount: z.number(),
});
export type CardTier = z.infer<typeof CardTierSchema>;

export const AffiliateCardRuleSchema = z.object({
  issuer: z.string(),
  annualFee: z.number().nullable(),
  tiers: z.array(CardTierSchema),
  appliesMonths: z.number().optional(),
  validUntil: z.string().optional(),
});
export type AffiliateCardRule = z.infer<typeof AffiliateCardRuleSchema>;

export const GlobalPricingRulesSchema = z.object({
  version: z.number().optional(),
  autoDebitDiscount: z.number(),
  registrationFee: z.number(),
  registrationInstallments: z.number(),
  bundle: z.object({
    newRate: z.number(),
    rerentRate: z.number(),
    simultaneousRate: z.number(),
    simultaneousRerentRate: z.number(),
    simultaneousWaivesRegistration: z.boolean(),
  }),
  prepay: z.record(z.union([z.string(), z.number()]), z.number()),
  business: z.record(z.union([z.string(), z.number()]), z.number()),
  penalty: z.object({
    purifierGroupRate: z.number(),
    mattressGroupRate: z.number(),
  }),
  totalTermMap: z.record(z.union([z.string(), z.number()]), z.number()),
  cards: z.array(AffiliateCardRuleSchema),
  cardsVerifiedAt: z.string().optional(),
  manualDiscountMax: z.number().optional(),
});
export type GlobalPricingRules = z.infer<typeof GlobalPricingRulesSchema>;

export const DEFAULT_PRICING_RULES: GlobalPricingRules = {
  version: 1,
  cardsVerifiedAt: undefined,
  autoDebitDiscount: 1000,
  registrationFee: 100000,
  registrationInstallments: 10,
  bundle: {
    newRate: 5, rerentRate: 3, simultaneousRate: 10, simultaneousRerentRate: 6, simultaneousWaivesRegistration: true,
  },
  prepay: { 12: 6, 24: 8, 36: 10 },
  business: { 36: 3, 60: 5, 72: 6, 84: 7 },
  penalty: { purifierGroupRate: 10, mattressGroupRate: 20 },
  totalTermMap: { 36: 60, 60: 60, 72: 72, 84: 84, 108: 108 },
  cards: [
    { issuer: "신한", annualFee: 27000, tiers: [{ minSpend: 300000, discount: 13000 }, { minSpend: 700000, discount: 17000 }, { minSpend: 1500000, discount: 30000 }] },
    { issuer: "현대", annualFee: 30000, tiers: [{ minSpend: 300000, discount: 15000 }, { minSpend: 700000, discount: 20000 }] },
    { issuer: "롯데", annualFee: null, tiers: [{ minSpend: 300000, discount: 13000 }, { minSpend: 700000, discount: 16000 }, { minSpend: 1200000, discount: 25000 }] },
    { issuer: "삼성", annualFee: 15000, tiers: [{ minSpend: 300000, discount: 7000 }, { minSpend: 700000, discount: 10000 }, { minSpend: 1200000, discount: 13000 }] },
    { issuer: "IBK", annualFee: 12000, tiers: [{ minSpend: 300000, discount: 13000 }, { minSpend: 700000, discount: 17000 }, { minSpend: 1200000, discount: 23000 }] },
    { issuer: "KB국민", annualFee: 30000, tiers: [{ minSpend: 300000, discount: 15000 }, { minSpend: 700000, discount: 20000 }] },
    { issuer: "우리", annualFee: null, tiers: [{ minSpend: 300000, discount: 10000 }, { minSpend: 700000, discount: 15000 }, { minSpend: 1000000, discount: 20000 }] },
    { issuer: "하나", annualFee: 25000, tiers: [{ minSpend: 300000, discount: 13000 }, { minSpend: 700000, discount: 18000 }, { minSpend: 1200000, discount: 25000 }] },
    { issuer: "NH농협", annualFee: 10000, tiers: [{ minSpend: 300000, discount: 10000 }, { minSpend: 700000, discount: 15000 }, { minSpend: 1200000, discount: 30000 }] },
  ],
  manualDiscountMax: 15000,
};

export interface QuoteSnapshot {
  monthlyFee: number;
  monthlyAfterCard: number;
  bundleRule: "none" | "bundle" | "simultaneous";
  totalPayable: number;
  ownershipTransferMonth: number;
  channel: Channel;
  specialCode?: string;
  rulesVersion: number;
  priceTableVersion: number;
  validUntil: string;
}
