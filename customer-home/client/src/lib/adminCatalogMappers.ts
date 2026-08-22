import type { DbCatalogProduct } from "../../../server/db/catalogTypes";
import type { CatalogProduct, CatalogSceneId } from "./adminCatalog";

export function mapDbProductToCatalogProduct(dbProduct: DbCatalogProduct): CatalogProduct {
  return {
    id: dbProduct.id,
    sceneId: (dbProduct.sceneId || "living") as CatalogSceneId,
    name: dbProduct.name || "",
    category: dbProduct.category || "",
    tags: dbProduct.tags ?? [],
    model: dbProduct.model || "",
    manufacturerModelNumber: dbProduct.manufacturerModelNumber ?? undefined,
    powerConsumption: dbProduct.powerConsumption ?? undefined,
    powerValue: typeof dbProduct.powerValue === "number" ? dbProduct.powerValue : undefined,
    powerUnit: dbProduct.powerUnit ?? undefined,
    installationConditions: dbProduct.installationConditions ?? undefined,
    badge: dbProduct.badge ?? undefined,
    image: dbProduct.image || "",
    specs: [dbProduct.specs?.[0] ?? "", dbProduct.specs?.[1] ?? ""],
    description: dbProduct.description ?? undefined,
    monthlyFee: dbProduct.monthlyFee ?? 0,
    rentalPlans: dbProduct.rentalPlans ?? {
      "3년": dbProduct.monthlyFee ?? 0,
      "5년": dbProduct.monthlyFee ?? 0,
      "7년": dbProduct.monthlyFee ?? 0,
      "9년": dbProduct.monthlyFee ?? 0,
    },
    placementLabel: dbProduct.placementLabel ?? undefined,
    size: dbProduct.size || "clamp(130px, 17vw, 260px)",
    visible: Boolean(dbProduct.visible),
    sortOrder: dbProduct.sortOrder ?? 0,
    positions: {
      desktop: { left: dbProduct.positions?.desktop?.left ?? 50, top: dbProduct.positions?.desktop?.top ?? 50 },
      tablet: { left: dbProduct.positions?.tablet?.left ?? 50, top: dbProduct.positions?.tablet?.top ?? 50 },
      mobile: { left: dbProduct.positions?.mobile?.left ?? 50, top: dbProduct.positions?.mobile?.top ?? 50 },
    },
  };
}

export function mapCatalogProductToUpsertInput(product: CatalogProduct, index: number) {
  return {
    id: product.id,
    sceneId: product.sceneId,
    name: product.name,
    category: product.category,
    model: product.model,
    manufacturerModelNumber: product.manufacturerModelNumber || undefined,
    powerConsumption: product.powerConsumption || undefined,
    powerValue: typeof product.powerValue === "number" ? Math.round(product.powerValue) : undefined,
    powerUnit: product.powerUnit,
    installationConditions: product.installationConditions || undefined,
    badge: product.badge,
    image: product.image,
    specs: [product.specs[0] || "", product.specs[1] || ""] as [string, string],
    description: product.description || undefined,
    monthlyFee: Math.round(product.monthlyFee || 0),
    rentalPlans: product.rentalPlans,
    placementLabel: product.placementLabel || undefined,
    size: product.size || "clamp(130px, 17vw, 260px)",
    tags: product.tags && product.tags.length > 0 ? product.tags : undefined,
    visible: product.visible,
    sortOrder: product.sortOrder ?? index,
    positions: {
      desktop: { left: product.positions.desktop.left, top: product.positions.desktop.top },
      tablet: { left: product.positions.tablet.left, top: product.positions.tablet.top },
      mobile: { left: product.positions.mobile.left, top: product.positions.mobile.top },
    },
  };
}
