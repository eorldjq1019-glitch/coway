import React from "react";
import type { DoodleKind } from "./types";
import { Doodle } from "./art";

interface FooterFloatingDoodlesProps {
  doodleList: { kind: DoodleKind; size: number; seed: number }[];
  doodleRefs: React.MutableRefObject<(HTMLDivElement | null)[]>;
  tl: { doodles: number };
  popDoodle: (k: number) => void;
}

export function FooterFloatingDoodles({
  doodleList,
  doodleRefs,
  tl,
  popDoodle,
}: FooterFloatingDoodlesProps) {
  if (doodleList.length === 0) return null;

  return (
    <div className="dcf-doodles" aria-hidden="true">
      {doodleList.map((d, k) => (
        <div
          key={k}
          className="dcf-doodle"
          ref={(el) => void (doodleRefs.current[k] = el)}
          style={{ width: d.size, height: d.size, marginLeft: -d.size / 2, marginTop: -d.size / 2 }}
          onPointerDown={() => popDoodle(k)}
        >
          <span className="dcf-doodle-in" style={{ "--d": tl.doodles + k * 70 + "ms" } as React.CSSProperties}>
            <svg viewBox="-16 -16 32 32" width={d.size} height={d.size}>
              <Doodle kind={d.kind} />
            </svg>
          </span>
        </div>
      ))}
    </div>
  );
}
