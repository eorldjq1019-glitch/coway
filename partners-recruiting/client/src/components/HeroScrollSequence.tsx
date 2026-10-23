import React, { useMemo, useRef, useState, useEffect, useCallback } from "react";
import { motion, useScroll, useTransform, useReducedMotion, useMotionValue, type MotionValue } from "framer-motion";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { RainbowWord } from "./RainbowWord";
import { HeroCollage } from "./HeroCollage";
import { WalletCard } from "./WalletCard";
import { pickHeroProductImages, type HeroProductCardItem } from "@/lib/randomProductImage";
import { getHeroCardSlots, getBoardCardSlots, getHeroSlotCardLayout, slotCardTopAt, computeScrollProgress } from "./heroLayout";
import { getHeroCardTheme, getCardBackground, HERO_CARD_SHADOW, HERO_PRODUCT_IMAGE_FILTER, HERO_PHOTO_OVERLAY_GRADIENT, HERO_LABEL_BG } from "./heroCardTheme";
import { resolveHeroCopy, splitHeadline } from "./heroCopy";

const AD_NOTE = "* 자세한 조건은 상담 시 안내";

export function buildHeroCards(heroItems: HeroProductCardItem[]): HeroProductCardItem[] {
  return [...heroItems.slice(0, 4).map((item) => ({ ...item, kind: item.kind ?? ("product" as const) })),
    { category: "partners", categoryLabel: "공식대리점", productName: "코웨이 더좋은 공식대리점", modelCode: "PARTNERS-OG", colorName: "", imageUrl: "/brand/hero-card-photo-partner.webp", srcSet: "/brand/hero-card-photo-partner-1x.webp 450w, /brand/hero-card-photo-partner.webp 900w", isFallback: false, kind: "photo" },
    { category: "merit", categoryLabel: "공식 혜택", productName: "세컨드잡 수익 혜택", modelCode: "MERIT-01", colorName: "", imageUrl: "/brand/hero-card-photo-benefit.webp", srcSet: "/brand/hero-card-photo-benefit-1x.webp 450w, /brand/hero-card-photo-benefit.webp 900w", isFallback: false, kind: "photo" }];
}

export function useHeroMotionValues(progress: MotionValue<number>) {
  const headlineOpacity = useTransform(progress, [0, 0.08, 0.18, 1], [1, 1, 0, 0]), headlineY = useTransform(progress, [0, 0.08, 0.18, 1], [0, 0, -60, -60]);
  const boardOpacity = useTransform(progress, [0, 0.56, 0.62, 1], [1, 1, 0, 0]), boardScale = useTransform(progress, [0, 0.20, 0.30, 0.45, 0.62], [0.92, 0.92, 1, 1, 0.94]);
  const boardY = useTransform(progress, [0, 0.45, 0.62, 1], ["0vh", "0vh", "-75vh", "-75vh"]), cardOpacity = useTransform(progress, [0, 0.56, 0.62, 1], [1, 1, 0, 0]);
  const walletOpacity = useTransform(progress, [0, 0.50, 0.58, 1], [0, 0, 1, 1]), walletY = useTransform(progress, [0, 0.50, 0.68, 1], ["70vh", "70vh", "0vh", "0vh"]);
  return { headlineOpacity, headlineY, boardOpacity, boardScale, boardY, cardOpacity, walletOpacity, walletY };
}

function HeroMotionCard({ item, idx, progress, cardOpacity, startX, startY, startRot, w }: { item: HeroProductCardItem; idx: number; progress: MotionValue<number>; cardOpacity: MotionValue<number>; startX: number; startY: number; startRot: number; w: number; }) {
  const x = useTransform(progress, [0, 0.30], [startX, 0]), y = useTransform(progress, [0, 0.30], [startY, 0]), rotate = useTransform(progress, [0, 0.30], [startRot, 0]);
  const theme = getHeroCardTheme(idx), isPhoto = item.kind === "photo";
  return (
    <motion.div data-testid={`hero-scroll-card-${idx}`} style={{ x, y, rotate, opacity: cardOpacity, background: getCardBackground(idx), borderColor: theme.border, boxShadow: HERO_CARD_SHADOW, width: `${w}px`, willChange: "transform" }} className="aspect-[3/4] rounded-[16px] sm:rounded-[20px] border relative overflow-hidden flex flex-col items-center justify-between p-2 sm:p-3">
      {isPhoto ? (
        <>
          <div className="hero-card-float w-full h-full absolute inset-0" style={{ animationDelay: `${idx * 0.15}s` }}>
            <img src={item.imageUrl} srcSet={item.srcSet} sizes="(max-width: 640px) 120px, 180px" alt={item.productName || item.categoryLabel} className="w-full h-full object-cover" loading="eager" />
          </div>
          <div className="absolute inset-x-0 bottom-0 h-[40%] pointer-events-none" style={{ background: HERO_PHOTO_OVERLAY_GRADIENT }} />
          <div className="w-full flex-1" /><span style={{ color: theme.labelColor, backgroundColor: HERO_LABEL_BG }} className="relative z-10 px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-tight truncate max-w-full shadow-xs">{item.categoryLabel}</span>
        </>
      ) : (
        <>
          <div className="hero-card-float w-full flex-1 flex items-center justify-center relative p-0.5" style={{ animationDelay: `${idx * 0.15}s` }}><img src={item.imageUrl} alt={item.productName || item.categoryLabel} className="w-full h-full object-contain" style={{ filter: HERO_PRODUCT_IMAGE_FILTER }} loading="eager" /></div>
          <span style={{ color: theme.labelColor, backgroundColor: HERO_LABEL_BG }} className="px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-tight truncate max-w-full shadow-xs">{item.categoryLabel}</span>
        </>
      )}
    </motion.div>
  );
}

export function useHeroSlotCardMotionValues(progress: MotionValue<number>, dims: { vw: number; vh: number }) {
  const layout = useMemo(() => getHeroSlotCardLayout(dims.vw, dims.vh), [dims.vw, dims.vh]);
  const cardOpacity = useTransform(progress, [0, 0.36, 0.40, 1], [0, 0, 1, 1]), cardScale = useTransform(progress, [0.36, 0.40], [0.92, 1]);
  const cardTop = useTransform(progress, (p) => slotCardTopAt(p, layout, dims.vh)), cardZIndex = useTransform(progress, (p) => (p < 0.62 ? 18 : 32));
  const cardClip = useTransform(progress, (p) => p < 0.68 ? "inset(0 0 0 0)" : p >= 0.78 ? "inset(0 0 78% 0)" : `inset(0 0 ${Math.round(((p - 0.68) / 0.10) * 78)}% 0)`);
  return { layout, cardOpacity, cardScale, cardTop, cardClip, cardZIndex, zIndex: cardZIndex, finalTop: layout.finalTop };
}

export function HeroSlotCard({ progress, dims }: { progress: MotionValue<number>; dims: { vw: number; vh: number } }) {
  const { layout, cardOpacity, cardScale, cardTop, cardClip, cardZIndex } = useHeroSlotCardMotionValues(progress, dims);
  return (
    <motion.div data-testid="hero-slot-card" style={{ position: "absolute", left: "50%", x: "-50%", top: cardTop, width: `${layout.cardW}px`, opacity: cardOpacity, scale: cardScale, clipPath: cardClip, zIndex: cardZIndex, pointerEvents: "none" }}>
      <img src="/brand/wallet-slot-card.webp" srcSet="/brand/wallet-slot-card-1x.webp 640w, /brand/wallet-slot-card.webp 1280w" sizes="(max-width: 640px) 60vw, 400px" alt="코웨이 멤버십 카드" className="w-full h-auto block select-none rounded-[6px] shadow-xs" />
    </motion.div>
  );
}

export interface HeroScrollSequenceProps {
  heroItems?: HeroProductCardItem[]; onItemsPicked?: (items: HeroProductCardItem[]) => void; onCtaClick?: () => void;
  eyebrow?: string; headline?: string; statLine?: string; ctaText?: string; ctaHref?: string; currentAmount?: number;
  sequenceDone?: boolean; onSequenceDone?: () => void; onScenarioChange?: (items: any[]) => void;
  prefersReducedMotion?: boolean; progressOverride?: MotionValue<number>;
}

export function HeroScrollSequence({
  heroItems: propHeroItems, onItemsPicked, onCtaClick, eyebrow: propEyebrow, headline: propHeadline, statLine: propStatLine,
  ctaText = "내가 신청하고 수수료 받아가자", ctaHref = "/apply", currentAmount, sequenceDone, onSequenceDone, onScenarioChange, prefersReducedMotion: propReducedMotion, progressOverride,
}: HeroScrollSequenceProps) {
  const trackRef = useRef<HTMLDivElement>(null), hookReducedMotion = useReducedMotion(), shouldReduceMotion = propReducedMotion ?? hookReducedMotion;
  const [headlineActive, setHeadlineActive] = useState(true), [walletActive, setWalletActive] = useState(false);
  const [dims, setDims] = useState(() => ({ vw: typeof window !== "undefined" ? window.innerWidth : 1280, vh: typeof window !== "undefined" ? window.innerHeight : 800 }));
  const [trackMetrics, setTrackMetrics] = useState({ top: 0, height: 0 }), [progressSource, setProgressSource] = useState<"useScroll" | "fallback">("useScroll");
  const [currentProgressVal, setCurrentProgressVal] = useState(0);

  const supportsDvh = useMemo(() => typeof CSS !== "undefined" && typeof CSS.supports === "function" ? CSS.supports("height", "100dvh") : false, []);
  const showDiag = useMemo(() => import.meta.env.DEV && typeof window !== "undefined" && new URLSearchParams(window.location.search).get("diag") === "1", []), DiagOverlay = useMemo(() => (showDiag ? React.lazy(() => import("./HeroDiagOverlay")) : null), [showDiag]);

  const measure = useCallback(() => {
    if (typeof window === "undefined") return;
    setDims({ vw: window.innerWidth, vh: window.innerHeight });
    if (trackRef.current) setTrackMetrics({ top: trackRef.current.getBoundingClientRect().top + window.scrollY, height: trackRef.current.getBoundingClientRect().height || trackRef.current.offsetHeight });
  }, []);

  useEffect(() => {
    measure();
    const onR = () => measure();
    window.addEventListener("resize", onR); window.addEventListener("orientationchange", onR); window.visualViewport?.addEventListener("resize", onR);
    const t1 = setTimeout(measure, 300), t2 = setTimeout(measure, 1200);
    return () => { window.removeEventListener("resize", onR); window.removeEventListener("orientationchange", onR); window.visualViewport?.removeEventListener("resize", onR); clearTimeout(t1); clearTimeout(t2); };
  }, [measure]);

  const { scrollYProgress } = useScroll(progressOverride ? undefined : { target: trackRef, offset: ["start start", "end end"] });
  const internalProgress = useMotionValue(0), progress = progressOverride ?? internalProgress;
  const isFallbackRef = useRef(false), startScrollYRef = useRef<number | null>(null);

  useEffect(() => {
    if (progressOverride) return;
    if (startScrollYRef.current === null && typeof window !== "undefined") startScrollYRef.current = window.scrollY;
    const unsub = scrollYProgress.on("change", (v) => { if (!isFallbackRef.current) internalProgress.set(v); });
    if (!isFallbackRef.current) internalProgress.set(scrollYProgress.get());

    const onScroll = () => {
      const scrollDist = typeof window !== "undefined" ? Math.abs(window.scrollY - (startScrollYRef.current ?? window.scrollY)) : 0;
      const forced = trackRef.current?.getAttribute("data-force-fallback") === "1";
      if (!isFallbackRef.current && (forced || (scrollDist >= 60 && scrollYProgress.get() < 0.001))) {
        isFallbackRef.current = true; setProgressSource("fallback");
      }
      if (isFallbackRef.current && typeof window !== "undefined" && trackRef.current) {
        const top = trackMetrics.top ?? 0;
        const height = trackMetrics.height || trackRef.current.offsetHeight;
        internalProgress.set(computeScrollProgress(window.scrollY, top, height, window.innerHeight));
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    if (trackRef.current?.getAttribute("data-force-fallback") === "1") onScroll();

    let obs: MutationObserver | null = null;
    if (typeof MutationObserver !== "undefined" && trackRef.current) {
      obs = new MutationObserver(() => { if (trackRef.current?.getAttribute("data-force-fallback") === "1") onScroll(); });
      obs.observe(trackRef.current, { attributes: true, attributeFilter: ["data-force-fallback"] });
    }
    return () => { unsub(); window.removeEventListener("scroll", onScroll); obs?.disconnect(); };
  }, [scrollYProgress, progressOverride, trackMetrics]);

  useEffect(() => {
    return progress.on("change", (v) => { setHeadlineActive(v < 0.32); setWalletActive(v >= 0.50); setCurrentProgressVal(v); });
  }, [progress]);

  const cardSlots = useMemo(() => getHeroCardSlots(dims.vw, dims.vh), [dims.vw, dims.vh]), boardSlots = useMemo(() => getBoardCardSlots(dims.vw, dims.vh), [dims.vw, dims.vh]);
  const { data: slidesData } = trpc.public.heroSlides.useQuery(), { data: configData } = trpc.public.config.useQuery();
  const rawItems = useMemo(() => propHeroItems && propHeroItems.length >= 4 ? propHeroItems : pickHeroProductImages(4), []);
  const cards = useMemo(() => buildHeroCards(rawItems), [rawItems]);
  useEffect(() => { if (onItemsPicked) onItemsPicked(cards); }, [cards, onItemsPicked]);
  const slide = slidesData?.[0];
  const { eyebrow, headline, statLine } = useMemo(() => resolveHeroCopy({
    prop: { eyebrow: propEyebrow, headline: propHeadline, statLine: propStatLine }, config: configData, slide,
  }), [propEyebrow, propHeadline, propStatLine, configData, slide]);
  const { leadLines, lastLineRest, lastWord } = useMemo(() => splitHeadline(headline), [headline]);
  const { headlineOpacity, headlineY, boardOpacity, boardScale, boardY, cardOpacity, walletOpacity, walletY } = useHeroMotionValues(progress);

  if (shouldReduceMotion) return (
    <div className="hero-scroll-static flex flex-col overflow-x-clip" data-testid="hero-scroll-static">
      <HeroCollage eyebrow={eyebrow} headline={headline} statLine={statLine} ctaText={ctaText} ctaHref={ctaHref} onCtaClick={onCtaClick} onItemsPicked={onItemsPicked} prefersReducedMotion={true} />
      <WalletCard heroItems={cards} currentAmount={currentAmount} sequenceDone={true} onScenarioChange={onScenarioChange} prefersReducedMotion={true} />
    </div>
  );

  return (
    <section ref={trackRef} className="relative h-[200vh] overflow-x-clip" data-testid="hero-scroll-track">
      {DiagOverlay && (
        <React.Suspense fallback={null}>
          <DiagOverlay dvhSupported={supportsDvh} reducedMotion={Boolean(shouldReduceMotion)} trackHeight={trackMetrics.height} stickyHeight={dims.vh} progress={currentProgressVal} source={progressSource} />
        </React.Suspense>
      )}
      <div style={supportsDvh ? { height: "100dvh" } : undefined} className="sticky top-0 h-[100vh] w-full overflow-hidden overflow-x-clip flex items-center justify-center relative select-none">
        <div className="absolute inset-0 pointer-events-none z-0" style={{ background: "radial-gradient(circle at 50% 35%, color-mix(in srgb, var(--color-foreground) 6%, transparent) 0%, transparent 70%)" }} />
        <motion.div data-testid="hero-scroll-headline" style={{ opacity: headlineOpacity, y: headlineY, pointerEvents: headlineActive ? "auto" : "none" }} className="relative z-30 max-w-[190px] sm:max-w-[620px] mx-auto text-center flex flex-col items-center gap-3 sm:gap-4 px-2 sm:px-4">
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-muted text-foreground text-xs font-bold tracking-wide">{eyebrow}</span>
          <h1 className="text-2xl sm:text-5xl lg:text-6xl font-extrabold text-foreground leading-[1.35] tracking-[-0.01em] sm:leading-[1.25] sm:tracking-tight">
            {leadLines.map((l, i) => <React.Fragment key={i}>{l}<br /></React.Fragment>)}
            {lastLineRest ? `${lastLineRest} ` : ""}{lastWord ? <RainbowWord>{lastWord}</RainbowWord> : null}
          </h1>
          <p className="text-xs sm:text-lg text-muted-foreground max-w-[500px] font-normal leading-relaxed">{statLine}</p>
          <p className="text-[11px] text-muted-foreground mt-1">{AD_NOTE}</p>
          <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-3 mt-2 sm:mt-4">
            <Link id="hero-cta" href={ctaHref} onClick={onCtaClick} className="rainbow-outline inline-flex items-center justify-center min-h-[44px] whitespace-nowrap px-6 py-2.5 sm:px-8 sm:py-3.5 text-sm sm:text-base font-bold text-foreground no-underline hover:opacity-90 shadow-[var(--shadow-subtle)] transition-all">{ctaText}</Link>
            <Link href="/customer" className="inline-flex items-center px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-foreground hover:opacity-75 transition-opacity">이미 세컨드잡 회원이신가요? 포털 →</Link>
          </div>
          {headlineActive && currentProgressVal < 0.05 && <p className="text-[11px] text-muted-foreground mt-3 animate-pulse">↓ 스크롤해서 예상 수입까지 확인해 보세요</p>}
        </motion.div>
        <motion.div style={{ y: boardY, scale: boardScale, willChange: "transform" }} className="absolute inset-x-0 mx-auto w-full max-w-[92vw] sm:max-w-[640px] z-20 pointer-events-none flex items-center justify-center">
          <motion.div data-testid="hero-scroll-board" style={{ opacity: boardOpacity, willChange: "transform" }} className="absolute inset-0 rounded-[24px] bg-card border border-border shadow-[var(--shadow-subtle)]" />
          <div className="relative grid grid-cols-3 gap-2 sm:gap-3 justify-items-center items-center p-3 sm:p-5 w-full">
            {cards.map((item, idx) => {
              const slot = cardSlots[idx] ?? cardSlots[0] ?? { x: 0, y: 0, rot: 0, w: 100 }, bSlot = boardSlots[idx] ?? boardSlots[0] ?? { x: 0, y: 0 };
              return <HeroMotionCard key={`${item.category}-${idx}`} item={item} idx={idx} progress={progress} cardOpacity={cardOpacity} startX={slot.x - bSlot.x} startY={slot.y - bSlot.y} startRot={slot.rot} w={slot.w} />;
            })}
          </div>
        </motion.div>
        <HeroSlotCard progress={progress} dims={dims} />
        <motion.div data-testid="hero-scroll-wallet" style={{ opacity: walletOpacity, y: walletY, willChange: "transform", pointerEvents: walletActive ? "auto" : "none" }} className="absolute inset-x-0 flex items-center justify-center z-30">
          <WalletCard heroItems={cards} currentAmount={currentAmount} sequenceDone={sequenceDone} onSequenceDone={onSequenceDone} onScenarioChange={onScenarioChange} progress={progress} />
        </motion.div>
      </div>
    </section>
  );
}

export default HeroScrollSequence;
