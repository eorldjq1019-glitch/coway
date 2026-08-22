import { useCallback, useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { HERO_STAT_LINES } from "@/constants/earnings";

export interface HeroSlide {
  image: string;
  alt: string;
  eyebrow: string;
  headline: string;
  statLine: string;
}

export const HERO_SLIDES: HeroSlide[] = [
  {
    image: "/manus-storage/coway-merit-income_db7096b6.jpg",
    alt: "코웨이 파트너스 부수입 창출",
    eyebrow: "당신의 평생 N잡!",
    headline: "언제 어디서나 부수입 창출 OK!",
    statLine: HERO_STAT_LINES.slide1,
  },
  {
    image: "/manus-storage/coway-merit-flexible-time_10ecbb24.jpg",
    alt: "자유로운 시간 활용 파트너스",
    eyebrow: "20대부터 60대까지 다양한 파트너스",
    headline: "직장인, 주부, 자영업자 모두 함께해요",
    statLine: HERO_STAT_LINES.slide2,
  },
  {
    image: "/manus-storage/coway-merit-support_1adb263d.jpg",
    alt: "온라인 교육 및 활동 지원",
    eyebrow: "온라인 강의 20분이면 누구나",
    headline: "망설임 없이 바로 시작할 수 있어요",
    statLine: HERO_STAT_LINES.slide3,
  },
  {
    image: "/manus-storage/coway-merit-performance_432a64a6.jpg",
    alt: "능력에 따른 수입 기회",
    eyebrow: "노력한 만큼 쌓이는 소득",
    headline: "누구에게도 간섭받지 않는 내 일",
    statLine: HERO_STAT_LINES.slide4,
  },
];

export function HomeHeroSwiper() {
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: false, align: "start" });
  const [selectedIndex, setSelectedIndex] = useState(0);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setSelectedIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    onSelect();
    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onSelect);
    return () => {
      emblaApi.off("select", onSelect);
      emblaApi.off("reInit", onSelect);
    };
  }, [emblaApi, onSelect]);

  return (
    <div className="hero-swiper-wrap">
      <div className="hero-swiper-viewport" ref={emblaRef} aria-label="파트너스 핵심 특장점 슬라이더">
        <div className="hero-swiper-container">
          {HERO_SLIDES.map((slide, index) => {
            const isFirst = index === 0;
            return (
              <div className="hero-swiper-slide" key={slide.image}>
                <div className="hero-slide-card">
                  <img
                    src={slide.image}
                    alt={slide.alt}
                    decoding="async"
                    loading={isFirst ? "eager" : "lazy"}
                    fetchPriority={isFirst ? "high" : "auto"}
                    className="hero-slide-img"
                  />
                  <div className="hero-slide-overlay">
                    <span className="hero-slide-eyebrow">{slide.eyebrow}</span>
                    <h2 className="hero-slide-title">{slide.headline}</h2>
                    <p className="hero-slide-stat">{slide.statLine}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="hero-swiper-pagination" aria-label={`슬라이드 ${selectedIndex + 1} / ${HERO_SLIDES.length}`}>
        <span className="hero-page-current">{selectedIndex + 1}</span>
        <span className="hero-page-divider">/</span>
        <span className="hero-page-total">{HERO_SLIDES.length}</span>
      </div>
    </div>
  );
}
