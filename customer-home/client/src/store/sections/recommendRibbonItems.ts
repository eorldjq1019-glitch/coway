import type { RibbonItem } from "./HomeRibbon";
import { bannersByKind } from "../storePageLogic";
import { formatFee } from "../storePrice";
import { getPriceDisclosure } from "@shared/priceDisclosure";
import { cardThumb } from "../storeTypeOptions";

export interface BuildRecommendRibbonItemsParams {
  banners?: any[] | null;
  published?: any[] | null;
  isMobile?: boolean;
  productIds?: string[] | null;
}

export function buildRecommendRibbonItems({
  banners,
  published,
  isMobile = false,
  productIds,
}: BuildRecommendRibbonItemsParams): RibbonItem[] {
  const productsMap = new Map<string, any>();
  for (const p of published || []) {
    if (p?.id) productsMap.set(p.id, p);
  }

  const items: RibbonItem[] = [];
  const usedProductIds = new Set<string>();
  const maxTarget = isMobile ? 6 : 8;

  // 0. 지정 상품: productIds 순서대로 공개 제품에 있고 cardThumb 가 있는 것만(중복 id 는 1번만) 넣는다 (linkUrl `/product/:id`)
  for (const id of productIds || []) {
    if (!id || usedProductIds.has(id)) continue;
    const prod = productsMap.get(id);
    if (!prod) continue;
    const img = cardThumb(prod);
    if (!img) continue;

    const disclosure = getPriceDisclosure(prod.priceTable, { fallbackAsOf: prod.updatedAt });
    const feeFormatted = disclosure ? formatFee(disclosure.monthlyFee) : null;

    items.push({
      id: prod.id,
      name: prod.name,
      imageUrl: img,
      monthlyFeeFormatted: feeFormatted,
      linkUrl: `/product/${prod.id}`,
      disclosure,
    });
    usedProductIds.add(prod.id);
  }

  // 1. 추천 배너 (이미 들어간 상품 제외)
  const bannerList = bannersByKind(banners || [], "recommend");
  for (const b of bannerList) {
    if (!b.linkUrl) continue;
    const match = b.linkUrl.match(/^\/product\/([^/?#]+)$/);
    if (!match) continue;
    const productId = match[1];
    if (usedProductIds.has(productId)) continue;
    const prod = productsMap.get(productId);
    if (!prod) continue;

    const disclosure = getPriceDisclosure(prod.priceTable, { fallbackAsOf: prod.updatedAt });
    const feeFormatted = disclosure ? formatFee(disclosure.monthlyFee) : null;

    items.push({
      id: b.id || productId,
      name: prod.name || b.title || "",
      imageUrl: b.imageUrl,
      monthlyFeeFormatted: feeFormatted,
      linkUrl: b.linkUrl,
      disclosure,
    });
    usedProductIds.add(productId);
  }

  // 2. 6장 미만이면 공개 제품 목록에서 채움 (최대 6장 또는 8장까지)
  if (items.length < 6) {
    for (const p of published || []) {
      if (!p || !p.id || usedProductIds.has(p.id)) continue;
      const disclosure = getPriceDisclosure(p.priceTable, { fallbackAsOf: p.updatedAt });
      const feeFormatted = disclosure ? formatFee(disclosure.monthlyFee) : null;
      const img = cardThumb(p);
      if (!img) continue;

      items.push({
        id: p.id,
        name: p.name,
        imageUrl: img,
        monthlyFeeFormatted: feeFormatted,
        linkUrl: `/product/${p.id}`,
        disclosure,
      });
      usedProductIds.add(p.id);
      if (items.length >= maxTarget) break;
    }
  }

  return items.slice(0, maxTarget);
}
