import React, { useMemo, useEffect } from "react";
import { Link } from "wouter";
import { useReducedMotion } from "framer-motion";
import { trpc } from "@/lib/trpc";
import { RainbowWord } from "./RainbowWord";
import { pickHeroProductImages, type HeroProductCardItem } from "@/lib/randomProductImage";
import { CmsUnconfiguredBadge } from "./CmsUnconfiguredBadge";

export interface HeroCollageProps {
  onCtaClick?: () => void;
  onItemsPicked?: (items: HeroProductCardItem[]) => void;
  eyebrow?: string;
  headline?: string;
  statLine?: string;
  ctaText?: string;
  ctaHref?: string;
}

const BG_CYCLE = ["#e8f1ff", "#d7ffe2", "#ffebd6", "#e8f1ff", "#d7ffe2", "#ffebd6"];

export function HeroCollage({
  onCtaClick,
  onItemsPicked,
  eyebrow: propEyebrow,
  headline: propHeadline,
  statLine: propStatLine,
  ctaText = "파트너스 신청하기",
  ctaHref = "/apply",
}: HeroCollageProps) {
  const shouldReduceMotion = useReducedMotion();
  const { data: slidesData } = trpc.public.heroSlides.useQuery();

  const heroItems = useMemo(() => pickHeroProductImages(4), []);

  const desktopCards = useMemo(() => {
    const list = [...heroItems.slice(0, 4)];
    list.push({
      category: "partners",
      categoryLabel: "파트너스",
      productName: "코웨이 파트너스",
      modelCode: "PARTNERS-OG",
      colorName: "",
      imageUrl: "/og-partners.png",
      isFallback: false,
    });
    list.push({
      category: "merit",
      categoryLabel: "공식 혜택",
      productName: "파트너 수익 혜택",
      modelCode: "MERIT-01",
      colorName: "",
      imageUrl: "/manus-storage/coway-merit-income_db7096b6.webp",
      isFallback: false,
    });
    return list;
  }, [heroItems]);

  useEffect(() => {
    if (onItemsPicked) onItemsPicked(desktopCards);
  }, [desktopCards, onItemsPicked]);

  const slide = slidesData?.[0];
  const eyebrow = propEyebrow || slide?.eyebrow || "코웨이 공식 세일즈 파트너 모집";
  const rawHeadline = propHeadline || slide?.headline || "상담만 연결해도 쌓이는 수수료";
  const statLine = propStatLine || slide?.statLine || "초기 비용 0원, 자유로운 일정으로 시작하는 프리랜서 파트너";

  const { titleMain, lastWord } = useMemo(() => {
    const words = rawHeadline.trim().split(" ");
    if (words.length <= 1) return { titleMain: rawHeadline, lastWord: "" };
    const last = words[words.length - 1]!;
    const rest = words.slice(0, -1).join(" ");
    return { titleMain: rest, lastWord: last };
  }, [rawHeadline]);

  const cardRotations = [-6, 5, -4, 6, -5, 5];

  return (
    <section className="relative overflow-hidden py-14 sm:py-20 px-4 min-h-[640px] flex items-center justify-center">
      <div
        className="absolute inset-0 pointer-events-none z-0"
        style={{
          background:
            "radial-gradient(circle at 50% 35%, rgba(142,81,255,0.12) 0%, rgba(38,192,255,0.10) 35%, rgba(255,161,48,0.10) 70%, transparent 85%)",
        }}
      />

      <div className="absolute inset-0 pointer-events-none select-none z-0 overflow-hidden">
        {desktopCards.map((item, idx) => {
          const deg = shouldReduceMotion ? 0 : cardRotations[idx] ?? 0;
          const posClasses = [
            "top-3 left-3 lg:top-8 lg:left-8",
            "top-3 right-3 lg:top-8 lg:right-8",
            "bottom-3 left-3 lg:bottom-12 lg:left-8",
            "bottom-3 right-3 lg:bottom-12 lg:right-8",
            "hidden lg:flex lg:top-1/2 lg:-translate-y-1/2 lg:left-8",
            "hidden lg:flex lg:top-1/2 lg:-translate-y-1/2 lg:right-8",
          ][idx] ?? "hidden";

          return (
            <div
              key={`${item.category}-${idx}`}
              className={`absolute w-24 h-32 lg:w-36 lg:h-48 rounded-[24px] border border-[oklab(0_0_0/0.06)] flex flex-col items-center justify-between p-[14px] transition-transform ${posClasses}`}
              style={{
                backgroundColor: BG_CYCLE[idx % BG_CYCLE.length],
                transform: `rotate(${deg}deg)`,
              }}
            >
              <div className="w-full flex-1 flex items-center justify-center relative p-0.5">
                <img
                  src={item.imageUrl}
                  alt={item.productName || "coway-merit"}
                  className="w-full h-full min-w-[90px] object-contain filter drop-shadow-[0_6px_6px_rgba(8,48,76,0.08)]"
                  loading="eager"
                  onError={(e) => {
                    const fallback = `/manus-storage/coway-merit-${(idx % 4) + 1}.webp`;
                    if ((e.currentTarget as HTMLImageElement).src !== fallback) {
                      (e.currentTarget as HTMLImageElement).src = fallback;
                    }
                  }}
                />
              </div>
              <span className="text-[10px] sm:text-xs font-semibold text-[#08304c] truncate max-w-full">
                {item.categoryLabel}
              </span>
            </div>
          );
        })}
      </div>

      <div className="relative z-10 max-w-[680px] mx-auto text-center flex flex-col items-center gap-4">
        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#e8f1ff] text-[#08304c] text-xs font-bold tracking-wide">
          {eyebrow}
          {(!slidesData || slidesData.length === 0) && (
            <CmsUnconfiguredBadge label="히어로 슬라이드" />
          )}
        </span>

        <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold text-[#08304c] leading-[1.15] tracking-tight">
          {titleMain}{" "}
          {lastWord ? <RainbowWord>{lastWord}</RainbowWord> : null}
        </h1>

        <p className="text-base sm:text-lg text-[#797979] max-w-[500px] font-normal leading-relaxed">
          {statLine}
        </p>

        <div className="flex flex-col sm:flex-row items-center gap-3 mt-4">
          <Link
            id="hero-cta"
            href={ctaHref}
            onClick={onCtaClick}
            className="rainbow-outline inline-flex items-center justify-center px-8 py-3.5 text-base font-bold text-[#08304c] no-underline hover:opacity-90 shadow-[var(--shadow-subtle)] transition-all"
          >
            {ctaText}
          </Link>
          <Link
            href="/customer"
            className="inline-flex items-center px-4 py-2 text-xs sm:text-sm font-semibold text-[#08304c] hover:opacity-75 transition-opacity"
          >
            이미 파트너인가요? 포털 →
          </Link>
        </div>
      </div>
    </section>
  );
}

export default HeroCollage;
