import React from "react";
import type { Art } from "./types";

export const ART_CREW_3: Record<string, Art> = {
  aircleaner: {
    k: 1.05,
    box: { l: -30, r: 30, t: -162, b: 6 },
    seat: "behind",
    eyes: [
      { x: -9, y: -102, r: 6, pupil: 2.8, max: 2.6 },
      { x: 9, y: -102, r: 6, pupil: 2.8, max: 2.6 },
    ],
    body: (hatch: string) => (
      <>
        <path d="M-26 -2 L-26 -120 C-26 -134 -14 -140 0 -140 C14 -140 26 -134 26 -120 L26 -2 Z" />
        <path d="M17 -136 C23 -132 26 -126 26 -120 L26 -2 L18 -2 L18 -120 C18 -126 18 -132 17 -136 Z" fill={hatch} stroke="none" />
        <circle className="a" cx="0" cy="-125" r="4" />
        <path className="n" d="M-5 -88 C-2 -85 2 -85 5 -88" />
        <path className="n thin" d="M-18 -70 L18 -70 M-18 -62 L18 -62 M-18 -54 L18 -54 M-18 -46 L18 -46 M-18 -38 L18 -38" />
        <path className="n thin" d="M-14 -148 C-10 -154 -4 -154 0 -148 M4 -152 C8 -158 14 -158 18 -152 M-22 -154 C-20 -158 -16 -160 -12 -158" />
      </>
    ),
  },
  humidifier: {
    k: 1.15,
    box: { l: -28, r: 28, t: -92, b: 2 },
    seat: "top",
    eyes: [
      { x: -7, y: -26, r: 4.6, pupil: 2.2, max: 1.8 },
      { x: 7, y: -26, r: 4.6, pupil: 2.2, max: 1.8 },
    ],
    idle: "dcf-sway",
    body: (hatch: string) => (
      <>
        <path d="M-24 -2 C-26 -20 -24 -40 -16 -48 L16 -48 C24 -40 26 -20 24 -2 Z" />
        <path d="M14 -46 C21 -38 23 -20 22 -2 L16 -2 C17 -20 16 -36 11 -46 Z" fill={hatch} stroke="none" />
        <path className="a" d="M-15 -12 L-15 -32 C-15 -36 -11 -38 -7 -38 L7 -38 C11 -38 15 -36 15 -32 L15 -12 Z" />
        <path d="M-12 -48 L-10 -56 L10 -56 L12 -48 Z" />
        <path d="M-4 -56 L-4 -63 L4 -63 L4 -56 Z" />
        <path className="n thin" d="M0 -68 C-6 -74 4 -80 -2 -86 M7 -68 C11 -74 3 -80 9 -88 M-7 -68 C-11 -73 -5 -78 -9 -83" />
        <path className="n" d="M-3 -17 C-1 -15 1 -15 3 -17" />
      </>
    ),
  },
  foodwaste: {
    k: 1.05,
    box: { l: -26, r: 26, t: -62, b: 2 },
    seat: "top",
    eyes: [
      { x: -8, y: -26, r: 5, pupil: 2.4, max: 2 },
      { x: 8, y: -26, r: 5, pupil: 2.4, max: 2 },
    ],
    body: (hatch: string) => (
      <>
        <path d="M-21 0 C-22 0 -22 -1 -22 -3 L-22 -40 L22 -40 L22 -3 C22 -1 22 0 21 0 Z" />
        <path d="M14 -40 L22 -40 L22 -3 C22 -1 22 0 21 0 L14 0 Z" fill={hatch} stroke="none" />
        <path className="a" d="M-24 -40 L-24 -47 C-24 -51 -20 -53 -16 -53 L16 -53 C20 -53 24 -51 24 -47 L24 -40 Z" />
        <path className="n" d="M-8 -53 L-8 -58 L8 -58 L8 -53" />
        <path className="n" d="M-4 -13 C-1 -10 1 -10 4 -13" />
      </>
    ),
  },
  drop: {
    k: 0.95,
    box: { l: -44, r: 44, t: -114, b: 6 },
    seat: "front",
    eyes: [
      { x: -12, y: -38, r: 7, pupil: 3.2, max: 3 },
      { x: 12, y: -38, r: 7, pupil: 3.2, max: 3 },
    ],
    idle: "dcf-bob",
    body: () => (
      <>
        <ellipse className="dcf-shadow" cx="0" cy="3" rx="30" ry="4" />
        <path className="a" d="M0 -110 C-10 -90 -40 -62 -40 -36 C-40 -13 -22 0 0 0 C22 0 40 -13 40 -36 C40 -62 10 -90 0 -110 Z" />
        <path className="n dcf-gloss" d="M-24 -52 C-24 -62 -18 -72 -12 -78" />
        <path className="n" d="M-8 -21 C-3 -16 3 -16 8 -21" />
      </>
    ),
  },
};
