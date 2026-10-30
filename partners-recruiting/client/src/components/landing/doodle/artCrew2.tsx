import React from "react";
import type { Art } from "./types";

export const ART_CREW_2: Record<string, Art> = {
  ghost: {
    k: 1.3,
    box: { l: -26, r: 26, t: -70, b: 0 },
    seat: "behind",
    eyes: [
      { x: -8, y: -44, r: 6.5, pupil: 3.2, max: 3 },
      { x: 9, y: -44, r: 6.5, pupil: 3.2, max: 3 },
    ],
    idle: "dcf-bob",
    body: (hatch) => (
      <>
        <path d="M-23 -14 L-23 -40 C-23 -59 -12 -67 0 -67 C12 -67 23 -59 23 -40 L23 -14 C12 -10 -12 -10 -23 -14 Z" />
        <path d="M13 -61 C21 -54 23 -46 23 -36 L23 -15 L15 -13 L15 -36 C15 -46 15 -54 13 -61 Z" fill={hatch} stroke="none" />
        <path className="n thin" d="M-16 -56 C-12 -61 -6 -63 -2 -63" />
        <path className="k" d="M-5 -33 C-3 -27 4 -27 6 -33 Z" />
        <path className="n thin" d="M-17 -35 l3 -2 M-14 -34 l3 -2 M14 -35 l3 -2 M17 -34 l3 -2" />
      </>
    ),
    front: () => (
      <>
        <path d="M-25 -32 C-27 -38 -21 -42 -17 -38 C-15 -42 -10 -41 -10 -36 L-11 -30 C-15 -28 -22 -28 -25 -32 Z" />
        <path d="M25 -32 C27 -38 21 -42 17 -38 C15 -42 10 -41 10 -36 L11 -30 C15 -28 22 -28 25 -32 Z" />
      </>
    ),
  },
  mushroom: {
    k: 1.12,
    box: { l: -27, r: 27, t: -56, b: 4 },
    seat: "front",
    eyes: [
      { x: -4.5, y: -16, r: 0, pupil: 1.9, max: 1.3 },
      { x: 4.5, y: -16, r: 0, pupil: 1.9, max: 1.3 },
    ],
    idle: "dcf-sway",
    body: (hatch) => (
      <>
        <ellipse className="dcf-shadow" cx="0" cy="2" rx="18" ry="3" />
        <path className="n" d="M-10 -15 L-17 -9 M10 -15 L17 -11" />
        <path d="M-10 0 C-12 -10 -10 -22 -8 -28 L8 -28 C10 -22 12 -10 10 0 C4 2 -4 2 -10 0 Z" />
        <path d="M5 -27 C9 -20 11 -10 10 0 C8 1 6 1.5 4 1.5 C6 -8 6 -18 2 -27 Z" fill={hatch} stroke="none" />
        <path className="r" d="M-25 -28 C-27 -45 -12 -55 0 -55 C12 -55 27 -45 25 -28 C14 -23 -14 -23 -25 -28 Z" />
        <circle cx="-12" cy="-40" r="4.2" />
        <circle cx="6" cy="-46" r="3.4" />
        <circle cx="15" cy="-34" r="3" />
        <circle cx="-2" cy="-33" r="2.4" />
        <path className="n" d="M-2 -10 C-1 -8 1 -8 2 -10" />
      </>
    ),
  },
  purifier: {
    k: 1,
    box: { l: -36, r: 36, t: -132, b: 6 },
    seat: "front",
    eyes: [
      { x: -8, y: -104, r: 5, pupil: 2.4, max: 2 },
      { x: 8, y: -104, r: 5, pupil: 2.4, max: 2 },
    ],
    idle: "dcf-sway",
    body: (hatch: string) => (
      <>
        <ellipse className="dcf-shadow" cx="0" cy="2" rx="36" ry="4" />
        <path d="M-30 -2 L-30 -116 C-30 -124 -24 -128 -16 -128 L16 -128 C24 -128 30 -124 30 -116 L30 -2 Z" />
        <path d="M20 -126 C26 -122 30 -118 30 -112 L30 -2 L22 -2 L22 -112 C22 -118 21 -122 20 -126 Z" fill={hatch} stroke="none" />
        <rect className="k" x="-18" y="-117" width="36" height="25" rx="7" />
        <path d="M-7 -86 L7 -86 L7 -76 L2 -71 L-2 -71 L-7 -76 Z" />
        <path className="a" d="M0 -64 C-3.5 -58 -4.5 -54 -3 -51 C-1.5 -49 1.5 -49 3 -51 C4.5 -54 3.5 -58 0 -64 Z" />
        <path d="M-9.5 -16 L-7.5 -42 L7.5 -42 L9.5 -16 Z" />
        <path className="a" d="M-9 -17 L-8.2 -31 L8.2 -31 L9 -17 Z" />
        <rect x="-21" y="-16" width="42" height="8" rx="3" />
        <path className="n thin" d="M-22 -96 L-26 -96 M22 -96 L26 -96" />
      </>
    ),
  },
};
