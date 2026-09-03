import type { PriceTable, Promotion, Variant, SceneImages } from "../../shared/pricing.js";

export type { PriceTable, Promotion, Variant, SceneImages };

export type InsertProductRentalPlan = {
  id?: string;
  productId: string;
  term: string;
  monthlyFee: number;
  createdAt?: Date;
};

export type ProductRentalPlan = {
  id: string;
  productId: string;
  term: string;
  monthlyFee: number;
  createdAt: Date;
};

export interface ProductPricingMeta {
  priceTable?: PriceTable;
  promotions?: Promotion[];
  variants?: Variant[];
  sceneImages?: SceneImages;
}

export default ProductPricingMeta;
