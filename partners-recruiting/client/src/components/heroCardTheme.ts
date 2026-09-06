export interface HeroCardTheme {
  idx: number;
  name: string;
  from: string;
  to: string;
  gradient: string;
  border: string;
  labelColor: string;
}

export const HERO_CARD_THEMES: readonly HeroCardTheme[] = [
  {
    idx: 0,
    name: "sky",
    from: "#e6f4ff",
    to: "#c9e6ff",
    gradient: "linear-gradient(135deg, #e6f4ff, #c9e6ff)",
    border: "rgba(38,192,255,.35)",
    labelColor: "#0b4a7a",
  },
  {
    idx: 1,
    name: "mint",
    from: "#e3fbea",
    to: "#bff2d0",
    gradient: "linear-gradient(135deg, #e3fbea, #bff2d0)",
    border: "rgba(0,204,61,.30)",
    labelColor: "#0f5a2e",
  },
  {
    idx: 2,
    name: "peach",
    from: "#fff0e0",
    to: "#ffd9b8",
    gradient: "linear-gradient(135deg, #fff0e0, #ffd9b8)",
    border: "rgba(255,161,48,.35)",
    labelColor: "#7a3d05",
  },
  {
    idx: 3,
    name: "lavender",
    from: "#efe9ff",
    to: "#dccdff",
    gradient: "linear-gradient(135deg, #efe9ff, #dccdff)",
    border: "rgba(142,81,255,.30)",
    labelColor: "#3f1f8a",
  },
  {
    idx: 4,
    name: "lemon",
    from: "#fff9dc",
    to: "#ffefa8",
    gradient: "linear-gradient(135deg, #fff9dc, #ffefa8)",
    border: "rgba(255,200,55,.40)",
    labelColor: "#6b5300",
  },
  {
    idx: 5,
    name: "rose",
    from: "#ffe9f2",
    to: "#ffcfe1",
    gradient: "linear-gradient(135deg, #ffe9f2, #ffcfe1)",
    border: "rgba(230,0,194,.25)",
    labelColor: "#7a0f52",
  },
] as const;

export function getHeroCardTheme(idx: number): HeroCardTheme {
  return HERO_CARD_THEMES[idx] ?? HERO_CARD_THEMES[0]!;
}

export const HERO_CARD_HIGHLIGHT = "radial-gradient(circle at 80% 15%, rgba(255,255,255,.75), transparent 45%)";
export const HERO_CARD_SHADOW = "0 8px 20px -12px rgba(8,48,76,.25)";
export const HERO_PRODUCT_IMAGE_FILTER = "drop-shadow(0 10px 12px rgba(8,48,76,.18))";
export const HERO_PHOTO_OVERLAY_GRADIENT = "linear-gradient(transparent, rgba(8,48,76,.65))";
export const HERO_LABEL_BG = "rgba(255, 255, 255, 0.7)";

export function getCardBackground(idx: number): string {
  const theme = getHeroCardTheme(idx);
  return `${HERO_CARD_HIGHLIGHT}, ${theme.gradient}`;
}

export function getRelativeLuminance(hex: string): number {
  const cleanHex = hex.replace("#", "");
  const r = parseInt(cleanHex.substring(0, 2), 16) / 255;
  const g = parseInt(cleanHex.substring(2, 4), 16) / 255;
  const b = parseInt(cleanHex.substring(4, 6), 16) / 255;

  const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function getContrastRatio(fgHex: string, bgHex: string = "#ffffff"): number {
  const l1 = getRelativeLuminance(fgHex);
  const l2 = getRelativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}
