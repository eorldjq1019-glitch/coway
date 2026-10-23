import React, { useState, useRef, useCallback, useEffect } from "react";
import { Link } from "wouter";
import { ChevronLeft, ChevronRight, Play, Pause } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { bannersByKind, galleryImages } from "../storePageLogic";
import { StoreSkeleton } from "../StoreSkeleton";
import { useStoreUi } from "../StoreUiContext";
import { bannerDeadlineLabel } from "./homeTopLogic";
import { isHeroBannerVisible } from "./homeHeroFilter";
import { useInViewAutoplay } from "./useInViewAutoplay";
import { HOME_TOP_TEXT } from "./homeTopTexts";
import { STORE_TEXT } from "../storeTexts";
import { displayModel } from "@shared/displayModel";

export function HomeHeroSection() {
  const { data: allBanners, isLoading, isError, refetch } = trpc.store.banners.useQuery();
  const { data: published } = trpc.products.published.useQuery();
  const { openConsult } = useStoreUi();
  const [currentIndex, setCurrentIndex] = useState(0);
  const containerRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const now = new Date();
  const banners = bannersByKind(allBanners || [], "hero").filter((b) => isHeroBannerVisible(b, now));

  const scrollToSlide = useCallback((index: number) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollTo({ left: index * track.clientWidth, behavior: "smooth" });
    setCurrentIndex(index);
  }, []);

  const handleNext = useCallback(() => {
    if (banners.length > 1) scrollToSlide((currentIndex + 1) % banners.length);
  }, [banners.length, currentIndex, scrollToSlide]);

  const handlePrev = useCallback(() => {
    if (banners.length > 1) scrollToSlide((currentIndex - 1 + banners.length) % banners.length);
  }, [banners.length, currentIndex, scrollToSlide]);

  const { isPlaying, togglePlay, handleUserInteraction } = useInViewAutoplay(containerRef, {
    totalSlides: banners.length,
    intervalMs: 4000,
    onNext: handleNext,
  });

  const handleScroll = useCallback(() => {
    if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    scrollTimeoutRef.current = setTimeout(() => {
      const track = trackRef.current;
      if (!track || track.clientWidth === 0) return;
      const index = Math.round(track.scrollLeft / track.clientWidth);
      if (index >= 0 && index < banners.length && index !== currentIndex) setCurrentIndex(index);
    }, 150);
  }, [banners.length, currentIndex]);

  useEffect(() => () => { if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current); }, []);

  if (isLoading) {
    return <div className="w-full aspect-[21/9] md:aspect-[3/1] max-h-[420px] mb-8"><StoreSkeleton className="w-full h-full rounded-lg" /></div>;
  }
  if (isError) {
    return (
      <div className="w-full py-8 text-center border border-border rounded-lg mb-8 flex flex-col items-center gap-2">
        <p className="text-xs text-muted-foreground">{HOME_TOP_TEXT.generalError}</p>
        <button type="button" onClick={() => refetch()} className="text-xs text-primary font-semibold hover:underline">{HOME_TOP_TEXT.retry}</button>
      </div>
    );
  }
  if (banners.length === 0) {
    const fallbackProducts = (published || []).slice(0, 3);
    return (
      <section className="w-full mb-8 p-4 md:p-6 rounded-lg border border-border bg-card">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-lg md:text-xl font-bold text-foreground">{HOME_TOP_TEXT.defaultProductTitle}</h2>
            <p className="text-xs md:text-sm text-muted-foreground mt-1">{HOME_TOP_TEXT.defaultProductDesc}</p>
          </div>
          <div className="flex items-center gap-2 w-full md:w-auto">
            <button type="button" onClick={() => openConsult({ intent: "apply" })} className="flex-1 md:flex-none h-12 px-6 rounded-lg bg-primary text-primary-foreground font-semibold text-sm hover:opacity-90 active:scale-[.98] transition-transform duration-75">{HOME_TOP_TEXT.heroApply}</button>
            <button type="button" onClick={() => openConsult({ intent: "consult" })} className="h-12 px-4 text-xs font-semibold text-muted-foreground hover:text-foreground active:scale-[.98] transition-transform duration-75">{HOME_TOP_TEXT.consultApply}</button>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {fallbackProducts.map((p) => {
            const thumb = galleryImages(p)[0];
            return (
              <Link key={p.id} href={`/product/${p.id}`} className="flex items-center gap-3 p-3 rounded-lg border border-border/70 hover:border-primary/50">
                {thumb && <img src={thumb} alt={p.name} width={56} height={56} className="w-14 h-14 object-cover rounded" />}
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-muted-foreground font-mono truncate">{displayModel(p.model)}</p>
                  <p className="text-sm font-semibold text-foreground truncate">{p.name}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <section ref={containerRef} className="relative w-full mb-8">
      <div className="relative w-full aspect-[21/9] md:aspect-[3/1] max-h-[420px] rounded-lg overflow-hidden border border-border/60 bg-neutral-900 hd2-enter" style={{ animationDelay: "0ms" }}>
        <div ref={trackRef} onScroll={handleScroll} onTouchStart={handleUserInteraction} onMouseDown={handleUserInteraction} onKeyDown={handleUserInteraction} className="flex w-full h-full overflow-x-auto snap-x snap-mandatory scrollbar-none">
          {banners.map((b, idx) => {
            const deadline = bannerDeadlineLabel(b.endAt, now);
            const isFirst = idx === 0;
            const bannerTitle = (b.title && b.title.trim()) || STORE_TEXT.defaultBannerTitle;
            return (
              <div key={b.id || idx} className="relative w-full h-full shrink-0 snap-start flex items-center justify-center bg-neutral-900">
                <a href={b.linkUrl || "#"} aria-label={bannerTitle} className="block w-full h-full relative">
                  <picture>
                    {b.mobileImageUrl && <source media="(max-width: 767px)" srcSet={b.mobileImageUrl} />}
                    <img src={b.imageUrl} alt={bannerTitle} width={1200} height={400} fetchPriority={isFirst ? "high" : "auto"} loading={isFirst ? "eager" : "lazy"} decoding={isFirst ? "sync" : "async"} className="w-full h-full object-cover" />
                  </picture>
                  {deadline && (
                    <div className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-full bg-black/85 text-white text-xs font-semibold">
                      {deadline}{HOME_TOP_TEXT.deadlineSuffix}
                    </div>
                  )}
                </a>
              </div>
            );
          })}
        </div>

        {banners.length > 1 && (
          <div className="flex items-center gap-0.5 absolute bottom-3 right-3 z-10 bg-black/85 rounded-full px-1.5 py-0.5 text-white text-xs">
            <button type="button" onClick={() => { handleUserInteraction(); handlePrev(); }} className="w-7 h-7 relative before:absolute before:-inset-2 before:content-[''] flex items-center justify-center hover:text-primary" aria-label={HOME_TOP_TEXT.prevBanner}>
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono text-[11px] px-1">{currentIndex + 1} / {banners.length}</span>
            <button type="button" onClick={() => { handleUserInteraction(); handleNext(); }} className="w-7 h-7 relative before:absolute before:-inset-2 before:content-[''] flex items-center justify-center hover:text-primary" aria-label={HOME_TOP_TEXT.nextBanner}>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={togglePlay} className="w-7 h-7 relative before:absolute before:-inset-2 before:content-[''] flex items-center justify-center hover:text-primary border-l border-white/20 ml-4" aria-label={isPlaying ? HOME_TOP_TEXT.pauseAutoplay : HOME_TOP_TEXT.playAutoplay}>
              {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            </button>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 mt-3 px-1">
        <button type="button" onClick={() => openConsult({ intent: "apply" })} style={{ animationDelay: "80ms" }} className="hd2-enter flex-1 h-12 rounded-lg bg-primary text-primary-foreground font-semibold text-sm hover:opacity-90 active:scale-[.98] transition-transform duration-75 flex items-center justify-center shadow-sm">
          {HOME_TOP_TEXT.heroApply}
        </button>
        <button type="button" onClick={() => openConsult({ intent: "consult" })} style={{ animationDelay: "160ms" }} className="hd2-enter h-12 px-5 rounded-lg border border-border/80 bg-card hover:bg-muted/50 text-foreground font-semibold text-xs active:scale-[.98] transition-transform duration-75 shrink-0">
          {HOME_TOP_TEXT.consultApply}
        </button>
      </div>
    </section>
  );
}

export default HomeHeroSection;
