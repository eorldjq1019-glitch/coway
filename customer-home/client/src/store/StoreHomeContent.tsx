import React from "react";
import { normalizeHomeLayout, type HomeLayout } from "@shared/homeLayout";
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

export function StoreHomeContent({ layout }: StoreHomeContentProps = {}) {
  const activeLayout = normalizeHomeLayout(layout);

  return (
    <div className="w-full">
      {activeLayout.sections.map((section) => {
        if (!section.visible) return null;
        switch (section.id) {
          case "hero":
            return <HomeHeroSection key="hero" />;
          case "categoryShortcuts":
            return (
              <Reveal key="categoryShortcuts">
                <HomeCategoryShortcuts groups={activeLayout.categoryShortcuts} />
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
                <HomeProductFinder finder={activeLayout.productFinder} />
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

export default StoreHomeContent;
