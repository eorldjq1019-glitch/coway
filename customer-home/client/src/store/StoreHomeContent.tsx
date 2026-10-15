import React from "react";
import { HomeHeroSection } from "./sections/HomeHeroSection";
import { HomeCategoryShortcuts } from "./sections/HomeCategoryShortcuts";
import { HomeBestSection } from "./sections/HomeBestSection";
import { HomeReviewSection } from "./sections/HomeReviewSection";
import { HomeQuickConsult } from "./sections/HomeQuickConsult";
import { HomeBenefitSection } from "./sections/HomeBenefitSection";
import { HomeRecommendSection } from "./sections/HomeRecommendSection";
import { HomeVideoSection } from "./sections/HomeVideoSection";
import { HomeMonthlyBenefits } from "./sections/HomeMonthlyBenefits";

export function StoreHomeContent() {
  return (
    <div className="w-full">
      {/* ① 배너 슬라이드 (hero) */}
      <HomeHeroSection />

      {/* ② 대분류 바로가기 */}
      <HomeCategoryShortcuts />

      {/* ③ 카테고리별 베스트 5 */}
      <HomeBestSection />

      {/* ④ 리뷰 (공개 리뷰가 있을 때만) */}
      <HomeReviewSection />

      {/* ⑤ 빠른 상담 신청 칸 */}
      <HomeQuickConsult />

      {/* ⑥ 공식 판매처 혜택 3가지 */}
      <HomeBenefitSection />

      {/* ⑦ 추천 기획 (recommend 배너) */}
      <HomeRecommendSection />

      {/* ⑧ 영상 (video 배너, YouTube) */}
      <HomeVideoSection />

      {/* ⑨ 이달의 혜택 (benefit 배너) */}
      <HomeMonthlyBenefits />
    </div>
  );
}

export default StoreHomeContent;
