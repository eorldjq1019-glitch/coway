import type React from "react";
import type { Seat, Floater } from "./math";

export type { Seat, Floater };

export type CrewKind =
  | "yeti"
  | "kid"
  | "bird"
  | "cat"
  | "ghost"
  | "mushroom"
  | "purifier"
  | "aircleaner"
  | "humidifier"
  | "foodwaste"
  | "drop";

export type DoodleKind =
  | "flame"
  | "sandwich"
  | "star"
  | "heart"
  | "bolt"
  | "sparkle"
  | "spiral"
  | "plane"
  | "drop"
  | "bubble";

export type DoodleCrewPreset = "auto" | "paper" | "night" | "riso" | "sunny";

export interface CrewMember {
  kind: CrewKind;
  letter: number;
  seat?: Seat;
  offset?: number;
  scale?: number;
  flip?: boolean;
  name?: string;
  says?: string;
}

export interface FooterLink {
  label: string;
  href?: string;
}

export interface FooterColumn {
  title: string;
  links: FooterLink[];
}

export interface FooterAction {
  label: string;
  href?: string;
  icon?: DoodleKind;
  variant?: "solid" | "outline";
  onClick?: () => void;
}

export interface DoodleCrewFooterProps {
  wordmark?: string;
  brand?: string;
  logoSrc?: string;
  blurb?: string;
  tagline?: string;
  columns?: FooterColumn[];
  actions?: FooterAction[];
  copyright?: string;
  legal?: FooterLink[];
  socials?: FooterLink[];
  backToTop?: boolean;
  crew?: CrewMember[];
  doodles?: DoodleKind[];
  doodleCount?: number;
  preset?: DoodleCrewPreset;
  palette?: { background?: string; ink?: string; accent?: string };
  fontFamily?: string;
  serifFamily?: string;
  tracking?: number;
  interactive?: boolean;
  height?: string;
  className?: string;
}

export type Eye = { x: number; y: number; r: number; pupil: number; max: number };

export type Art = {
  k: number;
  box: { l: number; r: number; t: number; b: number };
  eyes: Eye[];
  seat: Seat;
  body: (hatch: string) => React.ReactNode;
  front?: () => React.ReactNode;
  idle?: string;
};
