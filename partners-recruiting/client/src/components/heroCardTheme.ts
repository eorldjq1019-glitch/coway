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
  { idx: 0, name: "mono-0", from: "#fafafa", to: "#e8e8e8", gradient: "linear-gradient(135deg, #fafafa, #e8e8e8)", border: "rgba(0,0,0,.12)", labelColor: "#171717" },
  { idx: 1, name: "mono-1", from: "#f5f5f5", to: "#e0e0e0", gradient: "linear-gradient(135deg, #f5f5f5, #e0e0e0)", border: "rgba(0,0,0,.12)", labelColor: "#171717" },
  { idx: 2, name: "mono-2", from: "#f7f7f7", to: "#dcdcdc", gradient: "linear-gradient(135deg, #f7f7f7, #dcdcdc)", border: "rgba(0,0,0,.12)", labelColor: "#171717" },
  { idx: 3, name: "mono-3", from: "#f2f2f2", to: "#d8d8d8", gradient: "linear-gradient(135deg, #f2f2f2, #d8d8d8)", border: "rgba(0,0,0,.12)", labelColor: "#171717" },
  { idx: 4, name: "mono-4", from: "#eeeeee", to: "#d4d4d4", gradient: "linear-gradient(135deg, #eeeeee, #d4d4d4)", border: "rgba(0,0,0,.12)", labelColor: "#171717" },
  { idx: 5, name: "mono-5", from: "#f0f0f0", to: "#d0d0d0", gradient: "linear-gradient(135deg, #f0f0f0, #d0d0d0)", border: "rgba(0,0,0,.12)", labelColor: "#171717" },
];

const DEFAULT_THEME: HeroCardTheme = HERO_CARD_THEMES[0] ?? {
  idx: 0, name: "mono-0", from: "#fafafa", to: "#e8e8e8", gradient: "linear-gradient(135deg, #fafafa, #e8e8e8)", border: "rgba(0,0,0,.12)", labelColor: "#171717",
};

export function getHeroCardTheme(idx: number): HeroCardTheme {
  return HERO_CARD_THEMES[idx] ?? DEFAULT_THEME;
}

export const HERO_CARD_HIGHLIGHT = "radial-gradient(circle at 80% 15%, rgba(255,255,255,.75), transparent 45%)";
export const HERO_CARD_SHADOW = "0 8px 20px -12px rgba(8,48,76,.25)";
export const HERO_PRODUCT_IMAGE_FILTER = "drop-shadow(0 10px 12px rgba(8,48,76,.18))";
export const HERO_PHOTO_OVERLAY_GRADIENT = "linear-gradient(transparent, rgba(0,0,0,.6))";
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
