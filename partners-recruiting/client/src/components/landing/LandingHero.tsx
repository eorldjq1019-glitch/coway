import React, { useRef } from "react";
import { motion, useScroll, useTransform, useReducedMotion } from "framer-motion";
import { useHeroCopy } from "@/components/useHeroCopy";
import {
  DEFAULT_HERO_EYEBROW,
  DEFAULT_HERO_HEADLINE,
  DEFAULT_HERO_STAT_LINE,
} from "@/components/heroCopy";
import { trpc } from "@/lib/trpc";
import { gaCtaClick } from "@/lib/ga4";
import { getAttribution, getVisitorId } from "@/lib/attribution";
import { LandingText } from "./LandingText";

export interface LandingHeroProps {
  onInquiry?: () => void;
}

export function LandingHero({ onInquiry }: LandingHeroProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();

  const { ready, eyebrow, headline, statLine } = useHeroCopy({
    defaults: {
      eyebrow: DEFAULT_HERO_EYEBROW,
      headline: DEFAULT_HERO_HEADLINE,
      statLine: DEFAULT_HERO_STAT_LINE,
    },
  });

  const { mutate: track } = trpc.public.track.useMutation();
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"],
  });

  const yLayer1 = useTransform(scrollYProgress, [0, 1], ["0%", "70%"]);
  const yLayer2 = useTransform(scrollYProgress, [0, 1], ["0%", "55%"]);
  const yLayer3 = useTransform(scrollYProgress, [0, 1], ["0%", "40%"]);
  const yLayer4 = useTransform(scrollYProgress, [0, 1], ["0%", "10%"]);

  const handleInquiryClick = () => {
    track({ eventType: "cta_click", path: "/", visitorId: getVisitorId(), ...getAttribution() });
    gaCtaClick("hero");
    if (onInquiry) onInquiry();
    else document.getElementById("apply")?.scrollIntoView({ behavior: "smooth" });
  };

  const handleCalcClick = () => {
    track({ eventType: "cta_click", path: "/", visitorId: getVisitorId(), ...getAttribution() });
    gaCtaClick("hero_calc");
  };

  const headlineParts = (headline || "").split("\n");
  const firstLine = headlineParts[0] || "";
  const remainingLines = headlineParts.slice(1).join(" ");

  return (
    <>
      <section ref={containerRef} className="mh px px--king" id="top" aria-labelledby="heroTitle">
        <div className="px__layers" data-parallax-layers>
          <motion.div className="px__sky" data-parallax-layer="1" aria-hidden="true" style={{ y: shouldReduceMotion ? 0 : yLayer1 }}>
            <i className="px__spot"></i><i className="px__spot px__spot--2"></i><span className="px__rays"></span>
          </motion.div>
          <motion.div className="px__items" data-parallax-layer="2" aria-hidden="true" style={{ y: shouldReduceMotion ? 0 : yLayer2 }}>
            <span className="px__i px__i--pur">
              <svg className="px-art" fill="#fff" stroke="#1B1C1F" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="-40 -136 80 142" aria-hidden="true">
                <path d="M-30 -2 L-30 -116 C-30 -124 -24 -128 -16 -128 L16 -128 C24 -128 30 -124 30 -116 L30 -2 Z" />
                <rect x="-18" y="-117" width="36" height="25" rx="7" fill="#1B1C1F" /><circle cx="-8" cy="-104" r="5" /><circle cx="8" cy="-104" r="5" />
                <circle cx="-8" cy="-104" r="2.4" fill="#1B1C1F" /><circle cx="8" cy="-104" r="2.4" fill="#1B1C1F" />
                <path d="M-7 -86 L7 -86 L7 -76 L2 -71 L-2 -71 L-7 -76 Z" /><path fill="#4154FF" d="M0 -64 C-3.5 -58 -4.5 -54 -3 -51 C-1.5 -49 1.5 -49 3 -51 C4.5 -54 3.5 -58 0 -64 Z" />
                <path d="M-9.5 -16 L-7.5 -42 L7.5 -42 L9.5 -16 Z" /><path fill="#4154FF" d="M-9 -17 L-8.2 -31 L8.2 -31 L9 -17 Z" /><rect x="-21" y="-16" width="42" height="8" rx="3" />
              </svg>
            </span>
            <span className="px__i px__i--air">
              <svg className="px-art" fill="#fff" stroke="#1B1C1F" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="-34 -164 68 170" aria-hidden="true">
                <path d="M-26 -2 L-26 -120 C-26 -134 -14 -140 0 -140 C14 -140 26 -134 26 -120 L26 -2 Z" /><circle cx="0" cy="-125" r="4" fill="#4154FF" />
                <circle cx="-9" cy="-102" r="6" /><circle cx="9" cy="-102" r="6" /><circle cx="-9" cy="-102" r="2.8" fill="#1B1C1F" /><circle cx="9" cy="-102" r="2.8" fill="#1B1C1F" />
                <path fill="none" d="M-5 -88 C-2 -85 2 -85 5 -88" /><path fill="none" strokeWidth="1.6" d="M-18 -70 L18 -70 M-18 -62 L18 -62 M-18 -54 L18 -54 M-18 -46 L18 -46 M-18 -38 L18 -38" />
                <path fill="none" strokeWidth="1.6" d="M-14 -148 C-10 -154 -4 -154 0 -148 M4 -152 C8 -158 14 -158 18 -152" />
              </svg>
            </span>
            <span className="px__i px__i--hum">
              <svg className="px-art" fill="#fff" stroke="#1B1C1F" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="-30 -92 60 96" aria-hidden="true">
                <path d="M-24 -2 C-26 -20 -24 -40 -16 -48 L16 -48 C24 -40 26 -20 24 -2 Z" /><path fill="#4154FF" d="M-15 -12 L-15 -32 C-15 -36 -11 -38 -7 -38 L7 -38 C11 -38 15 -36 15 -32 L15 -12 Z" />
                <circle cx="-7" cy="-26" r="4.6" /><circle cx="7" cy="-26" r="4.6" /><circle cx="-7" cy="-26" r="2.2" fill="#1B1C1F" /><circle cx="7" cy="-26" r="2.2" fill="#1B1C1F" />
                <path d="M-12 -48 L-10 -56 L10 -56 L12 -48 Z" /><path d="M-4 -56 L-4 -63 L4 -63 L4 -56 Z" /><path fill="none" strokeWidth="1.6" d="M0 -68 C-6 -74 4 -80 -2 -86 M7 -68 C11 -74 3 -80 9 -88" />
              </svg>
            </span>
            <span className="px__i px__i--food">
              <svg className="px-art" fill="#fff" stroke="#1B1C1F" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" viewBox="-28 -62 56 66" aria-hidden="true">
                <path d="M-22 0 L-22 -40 L22 -40 L22 0 Z" /><path fill="#4154FF" d="M-24 -40 L-24 -47 C-24 -51 -20 -53 -16 -53 L16 -53 C20 -53 24 -51 24 -47 L24 -40 Z" />
                <path fill="none" d="M-8 -53 L-8 -58 L8 -58 L8 -53" /><circle cx="-8" cy="-24" r="5" /><circle cx="8" cy="-24" r="5" />
                <circle cx="-8" cy="-24" r="2.4" fill="#1B1C1F" /><circle cx="8" cy="-24" r="2.4" fill="#1B1C1F" /><path fill="none" d="M-4 -12 C-1 -9 1 -9 4 -12" />
              </svg>
            </span>
            <span className="px__spark px__spark--1">✦</span><span className="px__spark px__spark--2">✦</span><span className="px__spark px__spark--3">✦</span>
          </motion.div>
          <motion.div className="px__title" data-parallax-layer="3" style={{ y: shouldReduceMotion ? 0 : yLayer3 }}>
            <p className="px__kick"><img src="/landing/logo.png" alt="장팀장렌탈" width="1206" height="241" /><span>{eyebrow}</span></p>
            <h1 id="heroTitle" style={{ visibility: ready ? "visible" : "hidden" }}>
              {firstLine}
              {remainingLines ? (<><br /><span className="gold">{remainingLines}</span></>) : null}
            </h1>
            <span className="px__big" aria-hidden="true" data-text="RENTAL KING" />
          </motion.div>
          <motion.div className="px__front" data-parallax-layer="4" style={{ y: shouldReduceMotion ? 0 : yLayer4 }}>
            <picture className="px__person">
              <source srcSet="/landing/hero-person.webp" type="image/webp" />
              <img src="/landing/hero-person.webp" alt="정장 차림에 선글라스를 쓰고 팔짱을 낀 장팀장" width="739" height="1500" fetchPriority="high" />
            </picture>
            <div className="px__badges" aria-label="핵심 조건">
              <span className="kb kb--1"><b>₩0</b><LandingText k="hero.badge1" /></span>
              <span className="kb kb--2"><b>NO</b><LandingText k="hero.badge2" /></span>
              <span className="kb kb--3"><b>3.3%</b><LandingText k="hero.badge3" /></span>
            </div>
            <p className="px__tag">
              <svg width="18" height="14" viewBox="0 0 18 14" aria-hidden="true">
                <path d="M1 12 L2.5 3 L6.5 7 L9 1.5 L11.5 7 L15.5 3 L17 12 Z" fill="#FDBA39" stroke="#1B1C1F" strokeWidth="1.2" strokeLinejoin="round" />
              </svg>
              <b>장팀장</b> <LandingText k="hero.tag.role" />
            </p>
          </motion.div>
          <div className="px__fade" aria-hidden="true"></div>
        </div>
      </section>
      <div className="mh__after">
        {statLine && (
          <p className="mh__lead" style={{ whiteSpace: "pre-line" }}>
            {statLine}
          </p>
        )}
        <div className="mh__cta">
          <button className="btn btn--primary" type="button" data-sheet data-ev="cta_hero" onClick={handleInquiryClick}><LandingText k="hero.cta.inquiry" /></button>
          <a className="btn btn--line" href="#calc" data-ev="cta_hero_calc" onClick={handleCalcClick}><LandingText k="hero.cta.calc" /></a>
        </div>
        <p className="mh__note"><LandingText k="hero.note" /></p>
      </div>
    </>
  );
}
