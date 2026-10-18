import React, { useMemo, useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { bannersByKind } from "../storePageLogic";
import { formatFee } from "../storePrice";
import { HOME_BOTTOM_TEXT } from "./homeBottomTexts";
import { getPriceDisclosure } from "@shared/priceDisclosure";
import { HomeRibbon, RibbonItem } from "./HomeRibbon";
import { cardThumb } from "../storeTypeOptions";

export function HomeRecommendSection() {
  const { data: allBanners, isLoading: isBannerLoading } = trpc.store.banners.useQuery();
  const { data: published, isLoading: isProdLoading, isError: isProdError } = trpc.products.published.useQuery();
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const ribbonItems = useMemo(() => {
    const banners = bannersByKind(allBanners || [], "recommend");
    const productsMap = new Map<string, any>();
    for (const p of published || []) {
      if (p?.id) productsMap.set(p.id, p);
    }

    const items: RibbonItem[] = [];
    const usedProductIds = new Set<string>();

    for (const b of banners) {
      if (!b.linkUrl) continue;
      const match = b.linkUrl.match(/^\/product\/([^/?#]+)$/);
      if (!match) continue;
      const productId = match[1];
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

    // 6장 미만이면 공개 제품 목록에서 채움 (최대 6장 또는 8장까지)
    const maxTarget = isMobile ? 6 : 8;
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
  }, [allBanners, published, isMobile]);

  if (isBannerLoading || isProdLoading || isProdError || ribbonItems.length === 0) return null;

  return (
    <section className="mb-12">
      <h2 className="text-xl md:text-2xl font-bold text-foreground mb-4">
        {HOME_BOTTOM_TEXT.recommendSectionTitle}
      </h2>
      <HomeRibbon items={ribbonItems} />
    </section>
  );
}

export default HomeRecommendSection;
