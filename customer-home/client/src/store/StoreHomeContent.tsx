import React from "react";
import { normalizeHomeLayout, type HomeLayout, type SectionId } from "@shared/homeLayout";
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
import { HomeFaqSection } from "./sections/HomeFaqSection";
import { HomeQuickConsult } from "./sections/HomeQuickConsult";
import { Reveal } from "./sections/Reveal";

export interface StoreHomeContentProps {
  layout?: HomeLayout;
  wrapSection?: (sectionId: SectionId, visible: boolean, node: React.ReactNode) => React.ReactNode;
  showHidden?: boolean;
}

function StoreHomeContentView({
  layout,
  wrapSection,
  showHidden = false,
}: {
  layout: HomeLayout;
  wrapSection?: (sectionId: SectionId, visible: boolean, node: React.ReactNode) => React.ReactNode;
  showHidden?: boolean;
}) {
  return (
    <div className="w-full">
      {layout.sections.map((section) => {
        if (!section.visible && !showHidden) return null;
        let node: React.ReactNode = null;
        switch (section.id) {
          case "hero":
            node = <HomeHeroSection key="hero" />;
            break;
          case "categoryShortcuts":
            node = (
              <Reveal key="categoryShortcuts">
                <HomeCategoryShortcuts groups={layout.categoryShortcuts} />
              </Reveal>
            );
            break;
          case "best":
            node = (
              <Reveal key="best">
                <HomeBestSection />
              </Reveal>
            );
            break;
          case "recommend":
            node = (
              <Reveal key="recommend">
                <HomeRecommendSection productIds={layout.recommendProductIds} />
              </Reveal>
            );
            break;
          case "productFinder":
            node = (
              <Reveal key="productFinder">
                <HomeProductFinder finder={layout.productFinder} />
              </Reveal>
            );
            break;
          case "review":
            node = (
              <Reveal key="review">
                <HomeReviewSection />
              </Reveal>
            );
            break;
          case "video":
            node = (
              <Reveal key="video">
                <HomeVideoSection />
              </Reveal>
            );
            break;
          case "benefit":
            node = (
              <Reveal key="benefit">
                <HomeBenefitSection />
              </Reveal>
            );
            break;
          case "quickConsult":
            node = (
              <React.Fragment key="quickConsult">
                <Reveal key="faq">
                  <HomeFaqSection />
                </Reveal>
                <Reveal key="quickConsult">
                  <HomeQuickConsult />
                </Reveal>
              </React.Fragment>
            );
            break;
          default:
            return null;
        }
        if (!node) return null;
        return wrapSection ? (
          <React.Fragment key={section.id}>
            {wrapSection(section.id, section.visible, node)}
          </React.Fragment>
        ) : (
          node
        );
      })}
    </div>
  );
}

function StoreHomeContentWithQuery({ layout, wrapSection, showHidden }: StoreHomeContentProps) {
  const hasPropLayout = layout !== undefined;
  const publishedQuery = trpc.homeLayout.published.useQuery(undefined, {
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    enabled: !hasPropLayout,
  });

  const activeLayout = normalizeHomeLayout(
    hasPropLayout ? layout : publishedQuery.data?.layout
  );
  return <StoreHomeContentView layout={activeLayout} wrapSection={wrapSection} showHidden={showHidden} />;
}

export function StoreHomeContent({ layout, wrapSection, showHidden }: StoreHomeContentProps = {}) {
  const trpcContext = React.useContext(TRPCContext);
  if (!trpcContext) {
    return (
      <StoreHomeContentView
        layout={normalizeHomeLayout(layout)}
        wrapSection={wrapSection}
        showHidden={showHidden}
      />
    );
  }
  return <StoreHomeContentWithQuery layout={layout} wrapSection={wrapSection} showHidden={showHidden} />;
}

export default StoreHomeContent;
