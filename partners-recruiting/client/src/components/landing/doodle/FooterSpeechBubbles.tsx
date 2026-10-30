import React from "react";
import type { PlacedCrew } from "./FooterSvgStage";

interface FooterSpeechBubblesProps {
  placed: PlacedCrew[];
  talking: number;
  view: { x: number; y: number; w: number; h: number };
}

export function FooterSpeechBubbles({ placed, talking, view }: FooterSpeechBubblesProps) {
  const pct = (v: number, base: number, span: number) =>
    (((v - base) / span) * 100).toFixed(3) + "%";

  return (
    <div className="dcf-bubbles" aria-live="polite">
      {placed.map((p) =>
        talking === p.i && p.m.says ? (
          <div
            key={p.i}
            className={"dcf-bubble" + (p.x > view.x + view.w * 0.72 ? " is-left" : "")}
            style={{
              left: pct(p.x, view.x, view.w),
              top: pct(p.y + p.art.box.t * p.scale - 6, view.y, view.h),
            }}
          >
            {p.m.says}
          </div>
        ) : null,
      )}
    </div>
  );
}
