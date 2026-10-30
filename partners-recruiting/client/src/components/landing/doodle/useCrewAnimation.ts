import React from "react";
import type { PlacedCrew } from "./FooterSvgStage";

export interface FooterGazeItem {
  x: number;
  y: number;
  tx: number;
  ty: number;
  next: number;
  blinkAt: number;
  blink: number;
}

interface UseCrewAnimationProps {
  placed: PlacedCrew[];
  play: boolean;
  reduced: boolean;
  interactive: boolean;
  uid: string;
  doodlesTl: number;
  svgRef: React.RefObject<SVGSVGElement | null>;
  worldRef: React.RefObject<HTMLDivElement | null>;
  crewLayerRefs: React.MutableRefObject<(SVGGElement | null)[]>;
  eyeRefs: React.MutableRefObject<{ blink: SVGGElement | null; pupil: SVGGElement | null }[][]>;
  sim: React.MutableRefObject<{
    floaters: any[];
    w: number;
    h: number;
    px: number;
    py: number;
    inside: boolean;
    visible: boolean;
    gaze: FooterGazeItem[];
    seed: number;
    start: number;
  }>;
  stepFloater: any;
  lookAt: any;
  hash: (n: number) => number;
  paintDoodles: () => void;
}

export function useCrewAnimation({
  placed,
  play,
  reduced,
  interactive,
  uid,
  doodlesTl,
  svgRef,
  worldRef,
  crewLayerRefs,
  eyeRefs,
  sim,
  stepFloater,
  lookAt,
  hash,
  paintDoodles,
}: UseCrewAnimationProps) {
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const s = sim.current;
    let raf = 0;
    let last = performance.now();
    let boilAt = 0;
    let boil = 0;
    const rand = () => {
      s.seed = (s.seed * 16807) % 2147483647;
      return s.seed / 2147483647;
    };
    const svgPoint = (svg: SVGSVGElement, cx: number, cy: number) => {
      const m = svg.getScreenCTM();
      if (!m) return null;
      const inv = m.inverse();
      return { x: inv.a * cx + inv.c * cy + inv.e, y: inv.b * cx + inv.d * cy + inv.f };
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!s.visible || document.hidden) {
        last = now;
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now / 1000;
      const svg = svgRef.current;
      const world = worldRef.current;

      let target = null as null | { x: number; y: number };
      if (svg && s.inside && interactive) target = svgPoint(svg, s.px, s.py);
      for (let c = 0; c < placed.length; c++) {
        const p = placed[c];
        const g = (s.gaze[c] ||= { x: 0, y: 0, tx: 0, ty: 0, next: 0, blinkAt: t + 1 + hash(c * 3.7) * 3, blink: 0 });
        if (!target && t > g.next) {
          const other = placed[(c + 1 + Math.floor(rand() * Math.max(1, placed.length - 1))) % placed.length];
          if (other && rand() < 0.45) {
            g.tx = other.x;
            g.ty = other.y - 60 * other.scale;
          } else {
            g.tx = p.x + (rand() - 0.5) * 900;
            g.ty = p.y - 80 * p.scale + (rand() - 0.5) * 500;
          }
          g.next = t + 1.4 + rand() * 2.6;
        }
        if (t > g.blinkAt) {
          g.blink = 0.16;
          g.blinkAt = t + 2.2 + rand() * 4;
        }
        g.blink = Math.max(0, g.blink - dt);
        const lid = g.blink > 0 ? 0.12 + (Math.abs(g.blink - 0.08) / 0.08) * 0.88 : 1;
        const eyes = eyeRefs.current[c] || [];
        for (let e = 0; e < p.art.eyes.length; e++) {
          const eye = p.art.eyes[e];
          const ex = p.x + eye.x * p.scale * p.flip;
          const ey = p.y + eye.y * p.scale;
          const tx = target ? target.x : g.tx;
          const ty = target ? target.y : g.ty;
          const o = lookAt(ex, ey, tx, ty, eye.max, 220);
          const ref = eyes[e];
          if (!ref) continue;
          const key = "_o" + e;
          const prev = (g as unknown as { [k: string]: { x: number; y: number } })[key] || { x: 0, y: 0 };
          const ease = Math.min(1, dt * (target ? 14 : 6));
          const nx = prev.x + (o.x * p.flip - prev.x) * ease;
          const ny = prev.y + (o.y - prev.y) * ease;
          (g as unknown as { [k: string]: { x: number; y: number } })[key] = { x: nx, y: ny };
          if (ref.pupil) ref.pupil.setAttribute("transform", "translate(" + nx.toFixed(2) + " " + ny.toFixed(2) + ")");
          if (ref.blink) ref.blink.setAttribute("transform", "translate(0 " + (eye.y * (1 - lid)).toFixed(2) + ") scale(1 " + lid.toFixed(3) + ")");
        }
      }

      if (world && s.floaters.length) {
        const started = play && s.start ? now - s.start > doodlesTl || reduced : false;
        if (started) {
          const r = world.getBoundingClientRect();
          const px = s.inside && interactive ? s.px - r.left : NaN;
          const py = s.inside && interactive ? s.py - r.top : NaN;
          if (!reduced) for (const f of s.floaters) stepFloater(f, dt, t, s.w, s.h, px, py, 110, rand);
          paintDoodles();
        }
      }

      if (!reduced && now - boilAt > 125) {
        boilAt = now;
        boil = (boil + 1) % 3;
        const f = "url(#" + uid + "-boil" + boil + ")";
        for (const el of crewLayerRefs.current) if (el) el.setAttribute("filter", f);
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [placed, play, reduced, interactive, uid, doodlesTl, paintDoodles, crewLayerRefs, eyeRefs, sim, stepFloater, lookAt, hash, svgRef, worldRef]);
}
