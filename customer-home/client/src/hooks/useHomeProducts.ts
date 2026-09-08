import { useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { getStoredCatalog } from "@/lib/adminCatalog";
import { formatWon } from "@/lib/formatMoney";
import { Product } from "@/components/home/types";

export type CatalogStatus = "loading" | "ready" | "empty" | "error";

function mapToHomeProduct(product: any, isAdminPreview: boolean = false): any {
  const dPos = product?.positions?.desktop || { left: 50, top: 50 };
  const mPos = product?.positions?.mobile || { left: 50, top: 50 };
  const dLeft = typeof dPos.left === "number" ? dPos.left : 50;
  const dTop = typeof dPos.top === "number" ? dPos.top : 50;
  const mLeft = typeof mPos.left === "number" ? mPos.left : 50;
  const mTop = typeof mPos.top === "number" ? mPos.top : 50;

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
    price: formatWon(product.monthlyFee, { suffix: "~" }),
    monthlyFee: product.monthlyFee,
    rentalPlans: product.rentalPlans,
    position: {
      left: `${dLeft}%`,
      top: `${dTop}%`,
      mobileLeft: `${mLeft}%`,
      mobileTop: `${mTop}%`,
    },
    placementLabel: product.placementLabel,
    size: product.size,
    sizeScale: (product as any).sizeScale,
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
    if (dbProductsQuery.isError || (dbProductsQuery.data && dbProductsQuery.data.length === 0)) return "error";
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

    return [];
  }, [dbProductsQuery.data, publishedRank, isAdminPreview]);

  return { products, publishedRank, status, refetch: dbProductsQuery.refetch };
}
