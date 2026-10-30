import React from "react";
import type { DoodleCrewFooterProps, FooterLink } from "./types";
import { PRESETS, DEFAULT_CREW, DEFAULT_COLUMNS, DEFAULT_ACTIONS, DEFAULT_DOODLES } from "./presets";
import { hash, timeline, stepFloater, lookAt, type Floater } from "./math";
import { DEFAULT_FONT, DEFAULT_SERIF } from "./metrics";
import { FooterTopBand } from "./FooterTopBand";
import { FooterBottomBar } from "./FooterBottomBar";
import { FooterCta } from "./FooterCta";
import { FooterSvgStage } from "./FooterSvgStage";
import { FooterFloatingDoodles } from "./FooterFloatingDoodles";
import { FooterSpeechBubbles } from "./FooterSpeechBubbles";
import { useFooterLayout } from "./useFooterLayout";
import { useFooterDoodles } from "./useFooterDoodles";
import { useCrewAnimation, type FooterGazeItem } from "./useCrewAnimation";
import { useFooterInteraction } from "./useFooterInteraction";
import { useFooterVisibility } from "./useFooterVisibility";
import { computeGround } from "./computeGround";

export interface ExtendedDoodleCrewFooterProps extends DoodleCrewFooterProps {
  renderLink?: (link: FooterLink, className?: string) => React.ReactNode;
}

export function DoodleCrewFooter({
  wordmark = "MISCHIEF",
  brand = "mischief",
  logoSrc,
  blurb = "We draw every frame by hand and ship a new chapter every season. Come make a little trouble with us.",
  tagline = "A hand-drawn world for the troublemaker in all of us.",
  columns = DEFAULT_COLUMNS,
  actions = DEFAULT_ACTIONS,
  copyright = "© 2026 Mischief Games. Drawn by hand in Lisbon.",
  legal = [{ label: "Privacy", href: "#" }, { label: "Terms", href: "#" }, { label: "Cookies", href: "#" }],
  socials = [{ label: "Discord", href: "#" }, { label: "YouTube", href: "#" }, { label: "TikTok", href: "#" }, { label: "X", href: "#" }],
  backToTop = true,
  crew = DEFAULT_CREW,
  doodles = DEFAULT_DOODLES,
  doodleCount = 12,
  preset = "auto",
  palette,
  fontFamily = DEFAULT_FONT,
  serifFamily = DEFAULT_SERIF,
  tracking = -0.02,
  interactive = true,
  height = "760px",
  className,
  renderLink,
}: ExtendedDoodleCrewFooterProps) {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const word = wordmark.toUpperCase();
  const chars = React.useMemo(() => Array.from(word), [word]);
  const colors = { ...(PRESETS[preset] || PRESETS.auto), ...(palette || {}) };

  const rootRef = React.useRef<HTMLElement | null>(null);
  const svgRef = React.useRef<SVGSVGElement | null>(null);
  const worldRef = React.useRef<HTMLDivElement | null>(null);
  const crewLayerRefs = React.useRef<(SVGGElement | null)[]>([]);
  const eyeRefs = React.useRef<{ blink: SVGGElement | null; pupil: SVGGElement | null }[][]>([]);
  const doodleRefs = React.useRef<(HTMLDivElement | null)[]>([]);

  const { layout, placed, view } = useFooterLayout({ word, fontFamily, tracking, crew, chars });
  const words = tagline.split(/\s+/).filter(Boolean);
  const tl = timeline(chars.length, placed.length, words.length, actions.length);
  const ground = React.useMemo(() => computeGround(view), [view]);

  const sim = React.useRef({
    floaters: [] as Floater[],
    w: 0,
    h: 0,
    px: NaN,
    py: NaN,
    inside: false,
    visible: false,
    gaze: [] as FooterGazeItem[],
    seed: 1,
    start: 0,
  });

  const { play, reduced } = useFooterVisibility(rootRef, sim);
  const { talking, hopping, poke, toTop } = useFooterInteraction(interactive);
  const { doodleList, paintDoodles } = useFooterDoodles(doodles, doodleCount, worldRef, doodleRefs, sim);

  useCrewAnimation({
    placed,
    play,
    reduced,
    interactive,
    uid,
    doodlesTl: tl.doodles,
    svgRef,
    worldRef,
    crewLayerRefs,
    eyeRefs,
    sim,
    stepFloater,
    lookAt,
    hash,
    paintDoodles,
  });

  const popDoodle = (k: number) => {
    if (!interactive) return;
    const f = sim.current.floaters[k];
    if (f && f.pop <= 0) {
      f.pop = 1.4;
      paintDoodles();
    }
  };

  const hatch = "url(#" + uid + "-hatch)";
  const vars = {
    "--dcf-bg": colors.background,
    "--dcf-ink": colors.ink,
    "--dcf-accent": colors.accent,
    "--dcf-serif": serifFamily,
    "--dcf-display": fontFamily,
    minHeight: height,
  } as React.CSSProperties;

  return (
    <footer
      ref={rootRef}
      className={"lp dcf" + (className ? " " + className : "")}
      data-play={play || reduced ? "1" : "0"}
      data-interactive={interactive ? "1" : "0"}
      style={vars}
      onPointerMove={(e) => {
        sim.current.px = e.clientX;
        sim.current.py = e.clientY;
        sim.current.inside = true;
      }}
      onPointerDown={(e) => {
        sim.current.px = e.clientX;
        sim.current.py = e.clientY;
        sim.current.inside = true;
      }}
      onPointerLeave={() => {
        sim.current.inside = false;
      }}
    >
      <FooterTopBand
        logoSrc={logoSrc}
        brand={brand}
        blurb={blurb}
        columns={columns}
        renderLink={renderLink}
      />

      <div className="dcf-world" ref={worldRef}>
        <div className="dcf-stage">
          <h2 className="dcf-sr">{wordmark}</h2>
          <FooterSvgStage
            svgRef={svgRef}
            crewLayerRefs={crewLayerRefs}
            eyeRefs={eyeRefs}
            view={view}
            wordmark={wordmark}
            uid={uid}
            fontFamily={fontFamily}
            chars={chars}
            layout={layout}
            ground={ground}
            placed={placed}
            tl={tl}
            hopping={hopping}
            interactive={interactive}
            poke={poke}
            hatch={hatch}
            hash={hash}
          />
          <FooterSpeechBubbles placed={placed} talking={talking} view={view} />
        </div>

        <FooterFloatingDoodles
          doodleList={doodleList}
          doodleRefs={doodleRefs}
          tl={tl}
          popDoodle={popDoodle}
        />

        <FooterCta words={words} actions={actions} tl={tl} />
      </div>

      <FooterBottomBar
        copyright={copyright}
        legal={legal}
        socials={socials}
        backToTop={backToTop}
        toTop={() => toTop(reduced)}
        renderLink={renderLink}
      />
    </footer>
  );
}

export default DoodleCrewFooter;
