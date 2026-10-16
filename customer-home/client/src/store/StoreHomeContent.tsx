import React from "react";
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

export function StoreHomeContent() {
  return (
    <div className="w-full">
      {/* 1. 배너 슬라이드 (Hero: 첫 화면 즉시 노출, Reveal 제외) */}
      <HomeHeroSection />

      {/* 2. 대분류 바로가기 */}
      <Reveal>
        <HomeCategoryShortcuts />
      </Reveal>

      {/* 3. 카테고리별 베스트 5 */}
      <Reveal>
        <HomeBestSection />
      </Reveal>

      {/* 4. 추천 기획 (리본 캐러셀) */}
      <Reveal>
        <HomeRecommendSection />
      </Reveal>

      {/* 5. 원하는 제품 찾기 */}
      <Reveal>
        <HomeProductFinder />
      </Reveal>

      {/* 6. 리뷰 */}
      <Reveal>
        <HomeReviewSection />
      </Reveal>

      {/* 7. 영상 (YouTube) */}
      <Reveal>
        <HomeVideoSection />
      </Reveal>

      {/* 8. 공식 판매처 혜택 */}
      <Reveal>
        <HomeBenefitSection />
      </Reveal>

      {/* 9. 빠른 상담 신청 칸 */}
      <Reveal>
        <HomeQuickConsult />
      </Reveal>
    </div>
  );
}

export default StoreHomeContent;
