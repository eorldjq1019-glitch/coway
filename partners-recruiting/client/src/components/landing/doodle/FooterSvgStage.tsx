import React from "react";
import type { Art, CrewMember, Seat } from "./types";
import { renderCrewMember } from "./renderCrewMember";

export interface PlacedCrew {
  i: number;
  m: CrewMember;
  art: Art;
  seat: Seat;
  scale: number;
  x: number;
  y: number;
  flip: number;
}

interface FooterSvgStageProps {
  svgRef: React.RefObject<SVGSVGElement | null>;
  crewLayerRefs: React.MutableRefObject<(SVGGElement | null)[]>;
  eyeRefs: React.MutableRefObject<{ blink: SVGGElement | null; pupil: SVGGElement | null }[][]>;
  view: { x: number; y: number; w: number; h: number };
  wordmark: string;
  uid: string;
  fontFamily: string;
  chars: string[];
  layout: { x: number[]; w: number[]; width: number };
  ground: { d: string; tufts: string; pebbles: { x: number; y: number; r: number }[] };
  placed: PlacedCrew[];
  tl: { ground: number; member: (i: number) => number; letter: (i: number) => number };
  hopping: number;
  interactive: boolean;
  poke: (c: number) => void;
  hatch: string;
  hash: (n: number) => number;
}

export function FooterSvgStage({
  svgRef,
  crewLayerRefs,
  eyeRefs,
  view,
  wordmark,
  uid,
  fontFamily,
  chars,
  layout,
  ground,
  placed,
  tl,
  hopping,
  interactive,
  poke,
  hatch,
  hash,
}: FooterSvgStageProps) {
  return (
    <svg
      ref={svgRef}
      className="dcf-svg"
      viewBox={view.x.toFixed(1) + " " + view.y.toFixed(1) + " " + view.w.toFixed(1) + " " + view.h.toFixed(1)}
      aria-hidden="false"
      role="group"
      aria-label={wordmark + " — meet the crew"}
    >
      <defs>
        <pattern id={uid + "-hatch"} width="4.6" height="4.6" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
          <line x1="0" y1="0" x2="0" y2="4.6" style={{ stroke: "var(--dcf-ink)" }} strokeWidth="1.25" />
        </pattern>
        {[0, 1, 2].map((k) => (
          <filter key={k} id={uid + "-boil" + k} x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed={k * 7 + 3} result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        ))}
        <filter id={uid + "-ink"} x="-4%" y="-6%" width="108%" height="112%">
          <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="3" seed="11" result="edge" />
          <feDisplacementMap in="SourceGraphic" in2="edge" scale="5" xChannelSelector="R" yChannelSelector="G" result="rough" />
          <feTurbulence type="fractalNoise" baseFrequency="0.018 0.32" numOctaves="2" seed="4" result="streak" />
          <feColorMatrix in="streak" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -16 5.6" result="streakA" />
          <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="1" seed="9" result="speck" />
          <feColorMatrix in="speck" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -24 7.0" result="speckA" />
          <feComposite in="streakA" in2="speckA" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="holes" />
          <feComposite in="rough" in2="holes" operator="out" />
        </filter>
      </defs>

      <g ref={(el) => void (crewLayerRefs.current[0] = el)}>
        <g className="dcf-ground">
          <path className="dcf-draw" pathLength={1} d={ground.d} style={{ "--d": tl.ground + "ms" } as React.CSSProperties} />
          <path className="dcf-tufts dcf-fade" d={ground.tufts} style={{ "--d": tl.ground + 500 + "ms" } as React.CSSProperties} />
          {ground.pebbles.map((pb, k) => (
            <ellipse
              key={k}
              className="dcf-pebble dcf-fade"
              cx={pb.x}
              cy={pb.y}
              rx={pb.r * 1.5}
              ry={pb.r}
              style={{ "--d": tl.ground + 600 + "ms" } as React.CSSProperties}
            />
          ))}
        </g>
        {placed.filter((p) => p.seat === "behind").map((p) => renderCrewMember(p, "body", hopping, hatch, tl.member(p.i), eyeRefs))}
      </g>

      {chars.map((c, i) =>
        c === " " ? null : (
          <g
            key={i}
            className="dcf-letter"
            style={{ "--d": tl.letter(i) + "ms", "--r": ((hash(i * 2.3) - 0.5) * 9).toFixed(2) + "deg" } as React.CSSProperties}
          >
            <g className="dcf-glyph">
              <text x={layout.x[i]} y={0} fontSize={200} fontWeight={900} style={{ fontFamily }} filter={"url(#" + uid + "-ink)"}>
                {c}
              </text>
            </g>
            <path
              className="dcf-dust"
              d={
                "M" + (layout.x[i] - 6) + " -6 l-16 -6 M" + (layout.x[i] - 4) + " -16 l-12 -12 M" +
                (layout.x[i] + layout.w[i] + 6) + " -6 l16 -6 M" + (layout.x[i] + layout.w[i] + 4) + " -16 l12 -12"
              }
            />
          </g>
        ),
      )}

      <g ref={(el) => void (crewLayerRefs.current[1] = el)}>
        {placed.filter((p) => p.seat === "behind").map((p) => renderCrewMember(p, "front", hopping, hatch, tl.member(p.i), eyeRefs))}
        {placed.filter((p) => p.seat !== "behind").map((p) => renderCrewMember(p, "body", hopping, hatch, tl.member(p.i), eyeRefs))}
      </g>

      {interactive &&
        placed.map((p) => {
          const bx = p.flip > 0 ? [p.art.box.l, p.art.box.r] : [-p.art.box.r, -p.art.box.l];
          const top = p.art.box.t;
          const bottom = p.seat === "behind" ? -30 : p.art.box.b;
          return (
            <rect
              key={"hit" + p.i}
              className="dcf-hit"
              x={p.x + bx[0] * p.scale}
              y={p.y + top * p.scale}
              width={(bx[1] - bx[0]) * p.scale}
              height={(bottom - top) * p.scale}
              rx={12}
              role="button"
              tabIndex={0}
              aria-label={(p.m.name || p.m.kind) + (p.m.says ? ": " + p.m.says : "")}
              onClick={() => poke(p.i)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  poke(p.i);
                }
              }}
            />
          );
        })}
    </svg>
  );
}
