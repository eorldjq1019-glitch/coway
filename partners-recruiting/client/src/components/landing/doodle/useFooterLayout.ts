import React from "react";
import { clamp, layoutWord, seatPoint } from "./math";
import { estimate, measure, FONT_SIZE } from "./metrics";
import { ART } from "./art";
import type { CrewMember } from "./types";
import type { PlacedCrew } from "./FooterSvgStage";

const useIso = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

interface UseFooterLayoutProps {
  word: string;
  fontFamily: string;
  tracking: number;
  crew: CrewMember[];
  chars: string[];
}

export function useFooterLayout({
  word,
  fontFamily,
  tracking,
  crew,
  chars,
}: UseFooterLayoutProps) {
  const [metrics, setMetrics] = React.useState(() => estimate(word));

  useIso(() => {
    const run = () => {
      const m = measure(word, fontFamily);
      if (m) setMetrics(m);
    };
    run();
    const fonts = typeof document !== "undefined" ? (document as any).fonts : undefined;
    if (!fonts) return;
    let alive = true;
    fonts.ready?.then(() => alive && run());
    fonts.addEventListener?.("loadingdone", run);
    return () => {
      alive = false;
      fonts.removeEventListener?.("loadingdone", run);
    };
  }, [word, fontFamily]);

  const layout = React.useMemo(() => layoutWord(metrics.advances, tracking, FONT_SIZE), [metrics, tracking]);
  const cap = metrics.cap;

  const placed = React.useMemo(
    () =>
      crew
        .map((m, i) => {
          const art = ART[m.kind];
          if (!art || !chars.length) return null;
          const li = clamp(Math.floor(m.letter) || 0, 0, chars.length - 1);
          const scale = (cap / 144) * art.k * (m.scale ?? 1);
          const seat = m.seat || art.seat;
          const p = seatPoint(seat, layout.x[li], layout.w[li], cap, m.offset ?? 0, scale);
          return { i, m, art, seat, scale, ...p, flip: m.flip ? -1 : 1 };
        })
        .filter(Boolean) as PlacedCrew[],
    [crew, chars.length, layout, cap],
  );

  const view = React.useMemo(() => {
    let l = 0;
    let r = layout.width;
    let t = -cap;
    let b = 30;
    for (const p of placed) {
      const bx = p.flip > 0 ? [p.art.box.l, p.art.box.r] : [-p.art.box.r, -p.art.box.l];
      l = Math.min(l, p.x + bx[0] * p.scale);
      r = Math.max(r, p.x + bx[1] * p.scale);
      t = Math.min(t, p.y + p.art.box.t * p.scale);
      b = Math.max(b, p.y + p.art.box.b * p.scale);
    }
    const pad = 24;
    return { x: l - pad, y: t - pad, w: r - l + pad * 2, h: b - t + pad * 2 };
  }, [layout, placed, cap]);

  return { layout, cap, placed, view };
}
