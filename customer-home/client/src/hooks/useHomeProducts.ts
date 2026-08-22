import { useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { getStoredCatalog } from "@/lib/adminCatalog";
import { Product, defaultProducts } from "@/components/home/types";

function mapToHomeProduct(product: any): Product {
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
  };
}

export function useHomeProducts(isAdminPreview: boolean = false) {
  const publishedOrders = trpc.adminOps.sceneOrders.useQuery({}, { staleTime: 30_000, retry: false });
  const dbProductsQuery = trpc.products.published.useQuery(undefined, { staleTime: 30_000, retry: false });
  const publishedRank = useMemo(
    () => new Map((publishedOrders.data ?? []).map((item) => [`${item.sceneId}:${item.productId}`, item.sortOrder])),
    [publishedOrders.data]
  );

  const products = useMemo<Product[]>(() => {
    const storedCatalog = isAdminPreview ? getStoredCatalog() : null;

    if (storedCatalog) {
      const ordered = storedCatalog.products
        .filter((product) => product.visible)
        .sort(
          (a, b) =>
            (publishedRank.get(`${a.sceneId}:${a.id}`) ?? Number.MAX_SAFE_INTEGER) -
            (publishedRank.get(`${b.sceneId}:${b.id}`) ?? Number.MAX_SAFE_INTEGER)
        );
      return ordered.map(mapToHomeProduct);
    }

    if (dbProductsQuery.data && dbProductsQuery.data.length > 0) {
      const ordered = [...dbProductsQuery.data].sort(
        (a, b) =>
          (publishedRank.get(`${a.sceneId}:${a.id}`) ?? Number.MAX_SAFE_INTEGER) -
          (publishedRank.get(`${b.sceneId}:${b.id}`) ?? Number.MAX_SAFE_INTEGER)
      );
      return ordered.map(mapToHomeProduct);
    }

    const stored = getStoredCatalog();
    if (!stored) return defaultProducts;
    const ordered = stored.products
      .filter((product) => product.visible)
      .sort(
        (a, b) =>
          (publishedRank.get(`${a.sceneId}:${a.id}`) ?? Number.MAX_SAFE_INTEGER) -
          (publishedRank.get(`${b.sceneId}:${b.id}`) ?? Number.MAX_SAFE_INTEGER)
      );

    return ordered.map(mapToHomeProduct);
  }, [dbProductsQuery.data, publishedRank, isAdminPreview]);

  return { products, publishedRank };
}
