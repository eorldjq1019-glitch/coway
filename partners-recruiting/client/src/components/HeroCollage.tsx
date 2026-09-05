import React, { useMemo, useEffect } from "react";
import { Link } from "wouter";
import { useReducedMotion } from "framer-motion";
import { trpc } from "@/lib/trpc";
import { RainbowWord } from "./RainbowWord";
import { pickHeroProductImages, type HeroProductCardItem } from "@/lib/randomProductImage";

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

  const heroItems = useMemo(() => pickHeroProductImages(6), []);

  useEffect(() => {
    if (onItemsPicked) onItemsPicked(heroItems);
  }, [heroItems, onItemsPicked]);

  const slide = slidesData?.[0];
  const eyebrow = propEyebrow || slide?.eyebrow || "코웨이 공식 세일즈 파트너 모집";
  const rawHeadline = propHeadline || slide?.headline || "상담만 연결해도 쌓이는 수수료";
  const statLine = propStatLine || (slide as any)?.statLine || "초기 비용 0원, 자유로운 일정으로 시작하는 프리랜서 파트너";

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
        {heroItems.slice(0, 6).map((item, idx) => {
          const deg = shouldReduceMotion ? 0 : cardRotations[idx] ?? 0;
          const posClasses = [
            "top-4 left-3 sm:top-6 sm:left-4",
            "top-4 right-3 sm:top-10 sm:right-6",
            "bottom-12 left-3 sm:bottom-12 sm:left-8",
            "bottom-8 right-3 sm:bottom-10 sm:right-8",
            "hidden sm:flex sm:top-1/2 sm:-translate-y-1/2 sm:left-4 lg:left-10",
            "hidden sm:flex sm:top-1/2 sm:-translate-y-1/2 sm:right-4 lg:right-10",
          ][idx] ?? "hidden";

          return (
            <div
              key={`${item.category}-${idx}`}
              className={`absolute w-24 h-32 sm:w-36 sm:h-48 rounded-[24px] border border-[oklab(0_0_0/0.06)] flex flex-col items-center justify-between p-[14px] transition-transform ${posClasses}`}
              style={{
                backgroundColor: BG_CYCLE[idx % BG_CYCLE.length],
                transform: `rotate(${deg}deg)`,
              }}
            >
              <div className="w-full flex-1 flex items-center justify-center relative p-0.5">
                <img
                  src={item.imageUrl}
                  alt={item.productName || "coway-merit"}
                  className="w-full h-full object-contain filter drop-shadow-[0_6px_6px_rgba(8,48,76,0.08)]"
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
