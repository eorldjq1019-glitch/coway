import React, { useMemo, useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { HOME_BOTTOM_TEXT } from "./homeBottomTexts";
import { HomeRibbon } from "./HomeRibbon";
import { buildRecommendRibbonItems } from "./recommendRibbonItems";

export interface HomeRecommendSectionProps {
  productIds?: string[];
}

export function HomeRecommendSection({ productIds }: HomeRecommendSectionProps = {}) {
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

  const ribbonItems = useMemo(
    () =>
      buildRecommendRibbonItems({
        banners: allBanners,
        published,
        isMobile,
        productIds,
      }),
    [allBanners, published, isMobile, productIds]
  );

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
