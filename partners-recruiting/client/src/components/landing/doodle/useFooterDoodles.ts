import React from "react";
import { clamp, hash, type Floater } from "./math";
import type { DoodleKind } from "./types";

const useIso = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

export function useFooterDoodles(
  doodles: DoodleKind[],
  doodleCount: number,
  worldRef: React.RefObject<HTMLDivElement | null>,
  doodleRefs: React.MutableRefObject<(HTMLDivElement | null)[]>,
  sim: React.MutableRefObject<{
    floaters: Floater[];
    w: number;
    h: number;
    px: number;
    py: number;
    inside: boolean;
    visible: boolean;
    gaze: any[];
    seed: number;
    start: number;
  }>,
) {
  const doodleList = React.useMemo(() => {
    const kinds = doodles.length ? doodles : [];
    const n = kinds.length ? clamp(Math.floor(doodleCount) || 0, 0, 40) : 0;
    return Array.from({ length: n }, (_, k) => ({
      kind: kinds[k % kinds.length],
      size: 22 + hash(k * 4.7) * 14,
      seed: k,
    }));
  }, [doodles, doodleCount]);

  const paintDoodles = React.useCallback(() => {
    const s = sim.current;
    const k = clamp(s.w / 1100, 0.5, 1);
    for (let i = 0; i < s.floaters.length; i++) {
      const el = doodleRefs.current[i];
      const f = s.floaters[i];
      if (!el || !f) continue;
      let sc = k;
      let op = 1;
      if (f.pop > 0) {
        const age = 1.4 - f.pop;
        sc = k * (1 + Math.min(1, age / 0.3) * 0.7);
        op = Math.max(0, 1 - age / 0.3);
      }
      el.style.transform = "translate3d(" + f.x.toFixed(1) + "px," + f.y.toFixed(1) + "px,0) rotate(" + f.rot.toFixed(1) + "deg) scale(" + sc.toFixed(3) + ")";
      el.style.opacity = String(op);
    }
  }, [doodleRefs, sim]);

  useIso(() => {
    const el = worldRef.current;
    if (!el) return;
    const s = sim.current;
    const size = () => {
      const r = el.getBoundingClientRect();
      const ow = s.w;
      const oh = s.h;
      s.w = r.width;
      s.h = r.height;
      if (s.floaters.length !== doodleList.length || !ow) {
        s.floaters = doodleList.map((_d, k) => ({
          x: (0.04 + 0.92 * ((k + hash(k * 9.1) * 0.8) / Math.max(1, doodleList.length))) * r.width,
          y: (0.02 + hash(k * 3.3) * 0.56) * r.height,
          vx: 0,
          vy: 0,
          rot: (hash(k * 1.7) - 0.5) * 50,
          vr: (hash(k * 6.1) - 0.5) * 30,
          fall: 9 + hash(k * 2.9) * 16,
          phase: hash(k * 8.3) * Math.PI * 2,
          pop: 0,
        }));
      } else if (ow && oh) {
        for (const f of s.floaters) {
          f.x *= r.width / ow;
          f.y *= r.height / oh;
        }
      }
      paintDoodles();
    };
    size();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(size);
    ro.observe(el);
    return () => ro.disconnect();
  }, [doodleList, paintDoodles, sim, worldRef]);

  return { doodleList, paintDoodles };
}
