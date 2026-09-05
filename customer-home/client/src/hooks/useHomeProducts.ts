import { useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { getStoredCatalog, initialCatalog } from "@/lib/adminCatalog";
import { Product } from "@/components/home/types";

export type CatalogStatus = "loading" | "ready" | "empty" | "error";

function mapToHomeProduct(product: any, isAdminPreview: boolean = false): any {
  return {
    id: product.id,
    room: product.sceneId as Product["room"],
    name: product.name,
    category: product.category,
    model: product.model,
    manufacturerModelNumber: product.manufacturerModelNumber,
    powerConsumption: product.powerConsumption,
    powerValue: product.powerValue,
    powerUnit: product.powerUnit,
    installationConditions: product.installationConditions,
    badge: product.badge,
    image: product.image,
    specs: product.specs,
    description: product.description,
    price: `월 ${product.monthlyFee.toLocaleString("ko-KR")}원~`,
    monthlyFee: product.monthlyFee,
    rentalPlans: product.rentalPlans,
    position: {
      left: `${product.positions.desktop.left}%`,
      top: `${product.positions.desktop.top}%`,
      mobileLeft: `${product.positions.mobile.left}%`,
      mobileTop: `${product.positions.mobile.top}%`,
    },
    placementLabel: product.placementLabel,
    size: product.size,
    variants: (product.variants || []).filter((v: any) => isAdminPreview || v.status !== "discontinued"),
    sceneImages: product.sceneImages,
    priceTable: product.priceTable,
    promotions: product.promotions,
    minMonthlyFee: product.monthlyFee,
  };
}

export function useHomeProducts(isAdminPreview: boolean = false) {
  const publishedOrders = trpc.products.sceneOrders.useQuery({}, { staleTime: 30_000, retry: false });
  const dbProductsQuery = trpc.products.published.useQuery(undefined, { staleTime: 30_000, retry: false });

  const publishedRank = useMemo(
    () => new Map((publishedOrders.data ?? []).map((item) => [`${item.sceneId}:${item.productId}`, item.sortOrder])),
    [publishedOrders.data]
  );

  const status = useMemo<CatalogStatus>(() => {
    if (isAdminPreview) {
      const storedCatalog = getStoredCatalog();
      if (storedCatalog) {
        return storedCatalog.products.length > 0 ? "ready" : "empty";
      }
    }

    if (dbProductsQuery.isLoading) return "loading";
    if (dbProductsQuery.isError) return "error";
    if (dbProductsQuery.data) {
      return dbProductsQuery.data.length > 0 ? "ready" : "empty";
    }
    return "loading";
  }, [isAdminPreview, dbProductsQuery.isLoading, dbProductsQuery.isError, dbProductsQuery.data]);

  const products = useMemo<Product[]>(() => {
    const storedCatalog = isAdminPreview ? getStoredCatalog() : null;

    if (storedCatalog) {
      const ordered = storedCatalog.products
        .filter((product) => product.visible && (isAdminPreview || (product as any).status !== "discontinued"))
        .sort(
          (a, b) =>
            (publishedRank.get(`${a.sceneId}:${a.id}`) ?? Number.MAX_SAFE_INTEGER) -
            (publishedRank.get(`${b.sceneId}:${b.id}`) ?? Number.MAX_SAFE_INTEGER)
        );
      return ordered.map((p) => mapToHomeProduct(p, isAdminPreview));
    }

    if (dbProductsQuery.data && dbProductsQuery.data.length > 0) {
      const active = dbProductsQuery.data.filter((p: any) => isAdminPreview || p.status !== "discontinued");
      const ordered = [...active].sort(
        (a, b) =>
          (publishedRank.get(`${a.sceneId}:${a.id}`) ?? Number.MAX_SAFE_INTEGER) -
          (publishedRank.get(`${b.sceneId}:${b.id}`) ?? Number.MAX_SAFE_INTEGER)
      );
      return ordered.map((p) => mapToHomeProduct(p, isAdminPreview));
    }

    if (dbProductsQuery.isError || !dbProductsQuery.data || dbProductsQuery.data.length === 0) {
      const fallback = initialCatalog.products
        .filter((product) => product.visible && (isAdminPreview || (product as any).status !== "discontinued"))
        .sort(
          (a, b) =>
            (publishedRank.get(`${a.sceneId}:${a.id}`) ?? Number.MAX_SAFE_INTEGER) -
            (publishedRank.get(`${b.sceneId}:${b.id}`) ?? Number.MAX_SAFE_INTEGER)
        );
      return fallback.map((p) => mapToHomeProduct(p, isAdminPreview));
    }

    return [];
  }, [dbProductsQuery.data, dbProductsQuery.isError, publishedRank, isAdminPreview]);

  return { products, publishedRank, status, refetch: dbProductsQuery.refetch };
}
