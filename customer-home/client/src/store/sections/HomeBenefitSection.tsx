import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { bannersByKind } from "../storePageLogic";
import { STORE_TEXT } from "../storeTexts";
import { parseHomeBenefits } from "@shared/homeBenefits";

export function getDefaultHomeBenefits() {
  return [
    { title: STORE_TEXT.benefit1Title, desc: STORE_TEXT.benefit1Desc, enabled: false },
    { title: STORE_TEXT.benefit2Title, desc: STORE_TEXT.benefit2Desc, enabled: true },
    { title: STORE_TEXT.benefit3Title, desc: STORE_TEXT.benefit3Desc, enabled: true },
  ];
}

export function HomeBenefitSection() {
  const { data: allBanners } = trpc.store.banners.useQuery();
  const benefitBanners = bannersByKind(allBanners || [], "benefit");
  const { data: publicConfigs } = trpc.systemConfigs.public.useQuery(undefined, { staleTime: 300_000 });

  const [activeIndex, setActiveIndex] = useState(0);

  const homeBenefitsRaw = publicConfigs?.find((c) => c.key === "home_benefits")?.valueJson;
  const parsedItems = parseHomeBenefits(homeBenefitsRaw);
  const items = parsedItems || getDefaultHomeBenefits();

  const visibleItems = items
    .map((item, originalIndex) => ({ ...item, originalIndex }))
    .filter((item) => item.enabled)
    .map((item, visibleIdx) => ({
      ...item,
      num: String(visibleIdx + 1).padStart(2, "0"),
    }));

  if (visibleItems.length === 0) {
    return null;
  }

  const currentItem = visibleItems[activeIndex] || visibleItems[0];
  const currentBanner = benefitBanners[currentItem.originalIndex];
  const currentImg = currentBanner?.imageUrl || "";

  return (
    <section className="mb-12">
      <h2 className="text-xl md:text-2xl font-bold text-foreground mb-6">
        {STORE_TEXT.benefitTitle}
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-card border border-border rounded-lg p-6 md:p-8 shadow-sm">
        {/* 항목 목록 */}
        <div className="flex flex-col justify-center gap-3">
          {visibleItems.map((item, idx) => {
            const isActive = idx === (visibleItems[activeIndex] ? activeIndex : 0);
            return (
              <div
                key={idx}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => setActiveIndex(idx)}
                className={`p-4 rounded-lg border transition-all cursor-pointer flex items-start gap-4 select-none ${
                  isActive
                    ? "border-primary bg-primary/5 text-foreground"
                    : "border-border/60 bg-background/50 hover:border-border text-muted-foreground"
                }`}
              >
                <span
                  className={`text-xl font-bold font-mono ${
                    isActive ? "text-primary" : "text-muted-foreground/60"
                  }`}
                >
                  {item.num}
                </span>
                <div className="flex flex-col gap-1">
                  <h3 className="text-base font-bold text-foreground">{item.title}</h3>
                  <p className="text-xs text-muted-foreground">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* 배너 이미지 및 설명 */}
        <div className="flex flex-col justify-center items-center rounded-lg border border-border/60 bg-muted/20 p-6 text-center overflow-hidden min-h-[220px]">
          {currentImg ? (
            <div className="w-full h-44 md:h-52 rounded-md overflow-hidden mb-4 border border-border/40">
              <img
                src={currentImg}
                alt={currentItem.title}
                loading="lazy"
                className="w-full h-full object-cover"
              />
            </div>
          ) : null}
          <h4 className="text-base font-bold text-foreground mb-1">
            {currentItem.title}
          </h4>
          <p className="text-xs text-muted-foreground max-w-sm">
            {currentItem.desc}
          </p>
        </div>
      </div>
    </section>
  );
}

export default HomeBenefitSection;
