import React, { useMemo, useEffect } from "react";
import { Link } from "wouter";
import { useReducedMotion } from "framer-motion";
import { trpc } from "@/lib/trpc";
import { pickHeroProductImages, type HeroProductCardItem } from "@/lib/randomProductImage";
import { buildHeroCards } from "./HeroScrollSequence";

export interface HeroCollageProps {
  onCtaClick?: () => void;
  onItemsPicked?: (items: HeroProductCardItem[]) => void;
  eyebrow?: string;
  headline?: string;
  statLine?: string;
  ctaText?: string;
  ctaHref?: string;
  prefersReducedMotion?: boolean;
}

const BW_CARD_BG = [
  "bg-[#f4f4f4] dark:bg-[#262626]",
  "bg-[#e5e5e5] dark:bg-[#333333]",
  "bg-[#d4d4d4] dark:bg-[#404040]",
];
const BW_CARD_SHADOW = "0 1px 2px rgba(0,0,0,.08)";

function HeroCardInner({ item }: { item: HeroProductCardItem }) {
  if (item.kind === "photo") {
    return (
      <>
        <img
          src={item.imageUrl}
          srcSet={item.srcSet}
          sizes="(max-width: 640px) 120px, 180px"
          alt={item.productName || item.categoryLabel}
          className="absolute inset-0 w-full h-full object-cover rounded-xl"
          loading="eager"
        />
        <div
          className="absolute inset-x-0 bottom-0 h-[40%] pointer-events-none rounded-b-xl"
          style={{ background: "linear-gradient(transparent, rgba(0,0,0,.65))" }}
        />
        <div className="w-full flex-1" />
        <span className="relative z-10 px-2 py-0.5 rounded-md text-[10px] sm:text-xs font-bold truncate max-w-full shadow-xs bg-background text-foreground border border-border">
          {item.categoryLabel}
        </span>
      </>
    );
  }
  return (
    <>
      <div className="w-full flex-1 flex items-center justify-center relative p-0.5">
        <img
          src={item.imageUrl}
          alt={item.productName || item.categoryLabel}
          className="w-full h-full min-w-[70px] sm:min-w-[90px] object-contain drop-shadow-[0_4px_6px_rgba(0,0,0,.08)]"
          loading="eager"
        />
      </div>
      <span className="px-2 py-0.5 rounded-md text-[10px] sm:text-xs font-bold truncate max-w-full shadow-xs bg-background text-foreground border border-border">
        {item.categoryLabel}
      </span>
    </>
  );
}

function HeroHeadlineBlock({
  eyebrow, titleMain, lastWord, statLine, ctaHref, onCtaClick, ctaText, className = "",
}: {
  eyebrow: string; titleMain: string; lastWord: string; statLine: string;
  ctaHref: string; onCtaClick?: () => void; ctaText: string; className?: string;
}) {
  return (
    <div className={`relative z-10 max-w-[680px] mx-auto text-center flex flex-col items-center gap-4 ${className}`} data-testid="hero-static-headline-block">
      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-muted text-foreground text-xs font-bold tracking-wide border border-border">
        {eyebrow}
      </span>
      <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold text-foreground leading-[1.2] tracking-tight">
        {titleMain} {lastWord ? <span className="rainbow-word">{lastWord}</span> : null}
      </h1>
      <p className="text-base sm:text-lg text-muted-foreground max-w-[500px] font-normal leading-relaxed">
        {statLine}
      </p>
      <div className="flex flex-col sm:flex-row items-center gap-3 mt-2">
        <Link
          id="hero-cta"
          href={ctaHref}
          onClick={onCtaClick}
          className="rainbow-outline inline-flex items-center justify-center px-8 py-3.5 text-base font-bold bg-primary text-primary-foreground rounded-xl no-underline hover:opacity-90 shadow-[var(--shadow-subtle)] transition-all"
        >
          {ctaText}
        </Link>
        <Link
          href="/customer"
          className="inline-flex items-center px-4 py-2 text-xs sm:text-sm font-semibold text-foreground hover:opacity-75 transition-opacity"
        >
          이미 세컨드잡 회원이신가요? 포털 →
        </Link>
      </div>
    </div>
  );
}

export function HeroCollage({
  onCtaClick,
  onItemsPicked,
  eyebrow: propEyebrow,
  headline: propHeadline,
  statLine: propStatLine,
  ctaText = "신청하기",
  ctaHref = "/apply",
  prefersReducedMotion,
}: HeroCollageProps) {
  const motionReduced = useReducedMotion();
  const shouldReduceMotion = prefersReducedMotion ?? motionReduced;
  const { data: slidesData } = trpc.public.heroSlides.useQuery();

  const heroItems = useMemo(() => pickHeroProductImages(4), []);
  const desktopCards = useMemo(() => buildHeroCards(heroItems), [heroItems]);

  useEffect(() => {
    if (onItemsPicked) onItemsPicked(desktopCards);
  }, [desktopCards, onItemsPicked]);

  const slide = slidesData?.[0];
  const eyebrow = propEyebrow || slide?.eyebrow || "코웨이 공식 세컨드잡 모집";
  const rawHeadline = propHeadline || slide?.headline || "상담만 연결해도 쌓이는 수수료";
  const statLine = propStatLine || slide?.statLine || "초기 비용 0원, 자유로운 일정으로 시작하는 프리랜서 세컨드잡 회원";

  const { titleMain, lastWord } = useMemo(() => {
    const words = rawHeadline.trim().split(" ");
    if (words.length <= 1) return { titleMain: rawHeadline, lastWord: "" };
    const last = words[words.length - 1] ?? "";
    const rest = words.slice(0, -1).join(" ");
    return { titleMain: rest, lastWord: last };
  }, [rawHeadline]);

  const cardRotations = [-6, 5, -4, 6, -5, 5];

  if (shouldReduceMotion) {
    return (
      <section className="relative overflow-hidden py-10 sm:py-16 px-4 flex flex-col items-center justify-center min-h-[640px]">
        <HeroHeadlineBlock
          eyebrow={eyebrow} titleMain={titleMain} lastWord={lastWord} statLine={statLine}
          ctaHref={ctaHref} onCtaClick={onCtaClick} ctaText={ctaText} className="mb-8"
        />
        <div className="relative z-10 grid grid-cols-3 gap-2.5 sm:gap-4 max-w-[540px] mx-auto w-full select-none" data-testid="hero-static-cards-grid">
          {desktopCards.map((item, idx) => (
            <div
              key={`${item.category}-${idx}`}
              data-testid={`hero-static-card-${idx}`}
              className={`hero-static-card aspect-[3/4] rounded-xl rounded-[24px] border border-border dark:border-white/15 flex flex-col items-center justify-between p-2 sm:p-3 relative overflow-hidden ${BW_CARD_BG[idx % 3]}`}
              style={{ boxShadow: BW_CARD_SHADOW }}
            >
              <HeroCardInner item={item} />
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="relative overflow-hidden py-14 sm:py-20 px-4 min-h-[640px] flex items-center justify-center">
      <div className="absolute inset-0 pointer-events-none select-none z-0 overflow-hidden">
        {desktopCards.map((item, idx) => {
          const deg = cardRotations[idx] ?? 0;
          const posClasses = [
            "top-3 left-3 lg:top-8 lg:left-8", "top-3 right-3 lg:top-8 lg:right-8",
            "bottom-3 left-3 lg:bottom-12 lg:left-8", "bottom-3 right-3 lg:bottom-12 lg:right-8",
            "hidden lg:flex lg:top-1/2 lg:-translate-y-1/2 lg:left-8", "hidden lg:flex lg:top-1/2 lg:-translate-y-1/2 lg:right-8",
          ][idx] ?? "hidden";

          return (
            <div
              key={`${item.category}-${idx}`}
              className={`absolute w-24 h-32 lg:w-36 lg:h-48 rounded-xl rounded-[24px] border border-border dark:border-white/15 relative flex flex-col items-center justify-between p-2 lg:p-[14px] transition-transform ${BW_CARD_BG[idx % 3]} ${posClasses}`}
              style={{ boxShadow: BW_CARD_SHADOW, transform: `rotate(${deg}deg)` }}
            >
              <HeroCardInner item={item} />
            </div>
          );
        })}
      </div>
      <HeroHeadlineBlock
        eyebrow={eyebrow} titleMain={titleMain} lastWord={lastWord} statLine={statLine}
        ctaHref={ctaHref} onCtaClick={onCtaClick} ctaText={ctaText}
      />
    </section>
  );
}

export default HeroCollage;
