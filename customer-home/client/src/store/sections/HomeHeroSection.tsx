import React, { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight, Play, Pause } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { bannersByKind } from "../storePageLogic";
import { STORE_TEXT } from "../storeTexts";
import { StoreSkeleton } from "../StoreSkeleton";

export function HomeHeroSection() {
  const { data: allBanners, isLoading, isError, refetch } = trpc.store.banners.useQuery();
  const banners = bannersByKind(allBanners || [], "hero");

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);

  useEffect(() => {
    if (!isPlaying || banners.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % banners.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [isPlaying, banners.length]);

  if (isLoading) {
    return (
      <div className="w-full aspect-[21/9] md:aspect-[3/1] max-h-[420px] mb-8">
        <StoreSkeleton className="w-full h-full rounded-xl" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="w-full py-8 text-center border border-border rounded-xl mb-8 flex flex-col items-center gap-2">
        <p className="text-xs text-muted-foreground">{STORE_TEXT.generalError}</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="text-xs text-primary font-semibold hover:underline"
        >
          {STORE_TEXT.retry}
        </button>
      </div>
    );
  }

  if (banners.length === 0) return null;

  const current = banners[currentIndex];

  return (
    <section className="relative w-full aspect-[21/9] md:aspect-[3/1] max-h-[420px] rounded-xl overflow-hidden mb-8 border border-border/60 bg-neutral-900">
      <a href={current.linkUrl} className="block w-full h-full relative group">
        <picture>
          {current.mobileImageUrl && (
            <source media="(max-width: 767px)" srcSet={current.mobileImageUrl} />
          )}
          <img
            src={current.imageUrl}
            alt={current.title}
            className="w-full h-full object-cover"
          />
        </picture>
        {(current.title || current.subtitle) && (
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent flex flex-col justify-end p-6 md:p-8 text-white">
            {current.subtitle && (
              <p className="text-xs md:text-sm font-medium text-white/80 mb-1">
                {current.subtitle}
              </p>
            )}
            <h2 className="text-lg md:text-2xl font-bold">{current.title}</h2>
          </div>
        )}
      </a>

      {banners.length > 1 && (
        <>
          <div className="hidden md:flex items-center gap-2 absolute bottom-4 right-4 z-10 bg-black/40 backdrop-blur-sm rounded-full px-3 py-1 text-white text-xs">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                setCurrentIndex((prev) => (prev - 1 + banners.length) % banners.length);
              }}
              className="p-1 hover:text-[#ea580c]"
              aria-label="Previous"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-mono text-[11px]">
              {currentIndex + 1} / {banners.length}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                setCurrentIndex((prev) => (prev + 1) % banners.length);
              }}
              className="p-1 hover:text-[#ea580c]"
              aria-label="Next"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                setIsPlaying((p) => !p);
              }}
              className="p-1 hover:text-[#ea580c] border-l border-white/20 pl-2 ml-1"
              aria-label={isPlaying ? "Pause" : "Play"}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div className="flex md:hidden items-center justify-center gap-1.5 absolute bottom-3 inset-x-0 z-10">
            {banners.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                className={`h-1.5 rounded-full transition-all ${
                  idx === currentIndex ? "w-4 bg-white" : "w-1.5 bg-white/50"
                }`}
                aria-label={`Slide ${idx + 1}`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

export default HomeHeroSection;
