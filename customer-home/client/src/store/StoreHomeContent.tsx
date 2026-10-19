import React from "react";
import { normalizeHomeLayout, type HomeLayout } from "@shared/homeLayout";
import { TRPCContext } from "@trpc/react-query/shared";
import { trpc } from "../lib/trpc.js";
import { HomeHeroSection } from "./sections/HomeHeroSection";
import { HomeCategoryShortcuts } from "./sections/HomeCategoryShortcuts";
import { HomeBestSection } from "./sections/HomeBestSection";
import { HomeRecommendSection } from "./sections/HomeRecommendSection";
import { HomeProductFinder } from "./sections/HomeProductFinder";
import { HomeReviewSection } from "./sections/HomeReviewSection";
import { HomeVideoSection } from "./sections/HomeVideoSection";
import { HomeBenefitSection } from "./sections/HomeBenefitSection";
import { HomeQuickConsult } from "./sections/HomeQuickConsult";
import { Reveal } from "./sections/Reveal";

export interface StoreHomeContentProps {
  layout?: HomeLayout;
}

function StoreHomeContentView({ layout }: { layout: HomeLayout }) {
  return (
    <div className="w-full">
      {layout.sections.map((section) => {
        if (!section.visible) return null;
        switch (section.id) {
          case "hero":
            return <HomeHeroSection key="hero" />;
          case "categoryShortcuts":
            return (
              <Reveal key="categoryShortcuts">
                <HomeCategoryShortcuts groups={layout.categoryShortcuts} />
              </Reveal>
            );
          case "best":
            return (
              <Reveal key="best">
                <HomeBestSection />
              </Reveal>
            );
          case "recommend":
            return (
              <Reveal key="recommend">
                <HomeRecommendSection />
              </Reveal>
            );
          case "productFinder":
            return (
              <Reveal key="productFinder">
                <HomeProductFinder finder={layout.productFinder} />
              </Reveal>
            );
          case "review":
            return (
              <Reveal key="review">
                <HomeReviewSection />
              </Reveal>
            );
          case "video":
            return (
              <Reveal key="video">
                <HomeVideoSection />
              </Reveal>
            );
          case "benefit":
            return (
              <Reveal key="benefit">
                <HomeBenefitSection />
              </Reveal>
            );
          case "quickConsult":
            return (
              <Reveal key="quickConsult">
                <HomeQuickConsult />
              </Reveal>
            );
          default:
            return null;
        }
      })}
    </div>
  );
}

function StoreHomeContentWithQuery({ layout }: StoreHomeContentProps) {
  const hasPropLayout = layout !== undefined;
  const publishedQuery = trpc.homeLayout.published.useQuery(undefined, {
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    enabled: !hasPropLayout,
  });

  const activeLayout = normalizeHomeLayout(
    hasPropLayout ? layout : publishedQuery.data?.layout
  );
  return <StoreHomeContentView layout={activeLayout} />;
}

export function StoreHomeContent({ layout }: StoreHomeContentProps = {}) {
  const trpcContext = React.useContext(TRPCContext);
  if (!trpcContext) {
    return <StoreHomeContentView layout={normalizeHomeLayout(layout)} />;
  }
  return <StoreHomeContentWithQuery layout={layout} />;
}

export default StoreHomeContent;
