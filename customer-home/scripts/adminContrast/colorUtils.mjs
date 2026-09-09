import fs from "node:fs";
import path from "node:path";

export function hexToRgb(hex) {
  if (typeof hex !== "string") return null;
  let clean = hex.trim().replace(/^#/, "");
  if (clean.length === 3) clean = clean.split("").map((c) => c + c).join("");
  if (clean.length !== 6) return null;
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) return null;
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

export function getLuminance(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  const toLinear = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
}

export function calculateContrastRatio(color1, color2) {
  const l1 = getLuminance(color1), l2 = getLuminance(color2);
  if (l1 === null || l2 === null) return null;
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export function resolveColor(val, themeVars = {}) {
  if (!val || typeof val !== "string") return { hex: null, reason: "empty" };
  const str = val.trim();
  if (str.includes("url(") || str.includes("gradient")) return { hex: null, reason: "background-image/gradient" };
  if (/^rgba?\([^)]*,\s*0?\.?\d+\)/i.test(str) || /^hsla?\([^)]*,\s*0?\.?\d+\)/i.test(str)) {
    return { hex: null, reason: "semi-transparent rgba/hsla" };
  }
  if (str.startsWith("rgba(") || str.startsWith("hsla(")) return { hex: null, reason: "rgba/hsla" };
  if (str === "transparent" || str === "none") return { hex: null, reason: "transparent" };
  if (str === "inherit" || str === "currentColor") return { hex: null, reason: "inherit/currentColor" };

  const varMatch = str.match(/var\((--admin-[\w-]+)(?:,\s*([^)]+))?\)/);
  if (varMatch) {
    const varName = varMatch[1];
    const fallback = varMatch[2]?.trim();
    const resolved = themeVars[varName] || fallback;
    if (!resolved) return { hex: null, reason: `unresolved variable ${varName}` };
    return resolveColor(resolved, themeVars);
  }

  const hexMatch = str.match(/^#([0-9a-f]{3}|[0-9a-f]{6})\b/i);
  if (hexMatch) {
    let clean = hexMatch[1];
    if (clean.length === 3) clean = clean.split("").map((c) => c + c).join("");
    return { hex: `#${clean.toLowerCase()}`, reason: null };
  }
  if (str.toLowerCase() === "white") return { hex: "#ffffff", reason: null };
  if (str.toLowerCase() === "black") return { hex: "#000000", reason: null };

  return { hex: null, reason: `unsupported format (${str})` };
}

export function parseFontSizePx(fontSizeStr) {
  if (!fontSizeStr) return null;
  const match = fontSizeStr.trim().match(/^([\d.]+)(px|rem|em)?/);
  if (!match) return null;
  const val = parseFloat(match[1]);
  const unit = match[2] || "px";
  if (unit === "px") return val;
  if (unit === "rem" || unit === "em") return val * 16;
  return null;
}

export function isLargeText(fontSizeStr, fontWeightStr) {
  const px = parseFontSizePx(fontSizeStr);
  const isBold = fontWeightStr && (parseInt(fontWeightStr, 10) >= 700 || /bold/i.test(fontWeightStr));
  if (px !== null) {
    if (px >= 18.66) return true;
    if (px >= 14 && isBold) return true;
  }
  return false;
}

export function getRequiredRatio(fontSizeStr, fontWeightStr) {
  return isLargeText(fontSizeStr, fontWeightStr) ? 3.0 : 4.5;
}

export function findFilesRecursively(dir, filterFn) {
  let results = [];
  if (!fs.existsSync(dir)) return results;
  const list = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of list) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results = results.concat(findFilesRecursively(full, filterFn));
    } else if (entry.isFile() && filterFn(entry.name)) {
      results.push(full);
    }
  }
  return results;
}
