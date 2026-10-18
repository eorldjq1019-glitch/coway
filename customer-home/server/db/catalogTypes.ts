import type { PriceTable, Promotion, Variant, SceneImages } from "../../shared/pricing.js";

export type MediaAssetType = "product" | "scene" | "store";

export type InsertMediaAsset = {
  id?: string; assetType: MediaAssetType; entityId: string; fileKey: string; url: string;
  fileName: string; mimeType: string; byteSize: number; createdBy: string; createdAt?: Date;
  sourceHash?: string;
};

export type MediaAsset = {
  id: string; assetType: MediaAssetType; entityId: string; fileKey: string; url: string;
  fileName: string; mimeType: string; byteSize: number; createdBy: string; createdAt: Date;
  sourceHash?: string;
};

export type InsertMarkerClickEvent = { id?: string; productId: string; sceneId: string; sessionId: string; createdAt?: Date; };
export type MarkerClickEvent = { id: string; productId: string; sceneId: string; sessionId: string; createdAt: Date; };

export type SceneOrderStatus = "draft" | "published";

export type InsertSceneProductOrder = { id?: string; sceneId: string; productId: string; sortOrder: number; status: SceneOrderStatus; updatedBy: string; updatedAt?: Date; };
export type SceneProductOrder = { id: string; sceneId: string; productId: string; sortOrder: number; status: SceneOrderStatus; updatedBy: string; updatedAt: Date; };

export type InsertCatalogTag = { id?: string; slug: string; label: string; active?: number; createdBy: string; createdAt?: Date; updatedAt?: Date; };
export type CatalogTag = { id: string; slug: string; label: string; active: number; createdBy: string; createdAt: Date; updatedAt: Date; };

export type InsertProduct = {
  id: string;
  sceneId: string;
  name: string;
  category: string;
  model: string;
  manufacturerModelNumber?: string | null;
  powerConsumption?: string | null;
  powerValue?: number | null;
  powerUnit?: string | null;
  installationConditions?: string | null;
  badge?: string | null;
  image: string;
  specsJson: string[] | [string, string];
  description?: string | null;
  monthlyFee: number;
  placementLabel?: string | null;
  size?: string;
  sizeScale?: number | null;
  tagsJson?: string[] | null;
  visible?: number | boolean;
  sortOrder?: number;
  priceTable?: PriceTable;
  promotions?: Promotion[];
  variants?: Variant[];
  sceneImages?: SceneImages;
  detailImages?: string[];
  detailImagesMobile?: string[];
  specsTable?: { label: string; value: string }[];
  dimensions?: { widthMm?: number; heightMm?: number; depthMm?: number };
  createdAt?: Date;
  updatedAt?: Date;
};

export type Product = {
  id: string;
  sceneId: string;
  name: string;
  category: string;
  model: string;
  manufacturerModelNumber?: string;
  powerConsumption?: string;
  powerValue?: number;
  powerUnit?: string;
  installationConditions?: string;
  badge?: string;
  image: string;
  specsJson: string[] | [string, string];
  description?: string;
  monthlyFee: number;
  placementLabel?: string;
  size: string;
  sizeScale?: number;
  tagsJson?: string[];
  visible: number;
  sortOrder: number;
  priceTable?: PriceTable;
  promotions?: Promotion[];
  variants?: Variant[];
  sceneImages?: SceneImages;
  detailImages?: string[];
  detailImagesMobile?: string[];
  specsTable?: { label: string; value: string }[];
  dimensions?: { widthMm?: number; heightMm?: number; depthMm?: number };
  createdAt: Date;
  updatedAt: Date;
};


export type InsertProductRentalPlan = import("./catalogPricingTypes.js").InsertProductRentalPlan;
export type ProductRentalPlan = import("./catalogPricingTypes.js").ProductRentalPlan;
export type { ProductPricingMeta } from "./catalogPricingTypes.js";

export type ViewportBreakpoint = "desktop" | "tablet" | "mobile";

export type InsertProductPosition = {
  id?: string;
  productId: string;
  sceneId: string;
  breakpoint: ViewportBreakpoint;
  leftPercent: string;
  topPercent: string;
  createdAt?: Date;
};

export type ProductPosition = {
  id: string;
  productId: string;
  sceneId: string;
  breakpoint: ViewportBreakpoint;
  leftPercent: string;
  topPercent: string;
  createdAt: Date;
};

export type ProductI18nMap = Partial<Record<"en" | "ms" | "th" | "id" | "vi" | "zh" | "ja", { name?: string; spec1?: string; spec2?: string }>>;

export type DbCatalogProduct = {
  id: string;
  sceneId: string;
  name: string;
  category: string;
  model: string;
  manufacturerModelNumber?: string;
  powerConsumption?: string;
  powerValue?: number;
  powerUnit?: "W" | "kWh/월" | "kWh/년";
  installationConditions?: string;
  badge?: "추천" | "베스트";
  image: string;
  specs: [string, string];
  description?: string;
  monthlyFee: number;
  rentalPlans: Record<string, number>;
  placementLabel?: string;
  size: string;
  sizeScale?: number;
  tags?: string[];
  visible: boolean;
  sortOrder: number;
  positions: {
    desktop: { left: number; top: number };
    tablet: { left: number; top: number };
    mobile: { left: number; top: number };
  };
  i18n?: ProductI18nMap;
  dimensions?: { widthMm?: number; heightMm?: number; depthMm?: number };
  detailImages?: string[];
  detailImagesMobile?: string[];
};


export type CatalogProductWithVersion = DbCatalogProduct & { version: number };
