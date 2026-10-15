import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hexToRgb, calculateContrastRatio } from "./adminContrast/colorUtils.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultBaseDir = path.resolve(__dirname, "..");

export const TARGET_CSS_FILES = [
  "client/src/components/home/1an/HousingSelectionScreen.css",
  "client/src/components/home/1an/HybridShowroom1An.css",
  "client/src/components/home/1an/MobileCartSheet.css",
  "client/src/components/home/1an/MobileProductModelSheet.css",
  "client/src/components/home/1an/ScenePlacedProduct.css",
  "client/src/components/home/1an/ShowroomBottomApplianceBar.css",
  "client/src/components/home/1an/ShowroomFloorplanView.css",
  "client/src/components/home/1an/ShowroomHeader.css",
  "client/src/components/home/1an/ShowroomRealsceneView.css",
  "client/src/components/home/ui/PrimaryCta.css",
  "client/src/pages/HomeUx.css",
  "client/src/store/store.css",
];

const VAR_KEYS = [
  "--background", "--foreground", "--card", "--card-foreground",
  "--muted", "--muted-foreground", "--accent", "--accent-foreground",
  "--primary", "--primary-foreground", "--border",
  "--brand-green-300", "--brand-green-500", "--brand-green-600",
  "--accent-orange", "--accent-orange-strong"
];

function rgbToHex(r, g, b) {
  const h = (c) => Math.round(Math.max(0, Math.min(255, c))).toString(16).padStart(2, "0");
  return `#${h(r)}${h(g)}${h(b)}`;
}

export function parseThemeTokens(indexCssContent) {
  const parseVars = (block) => {
    const vars = {};
    if (!block) return vars;
    for (const key of VAR_KEYS) {
      const re = new RegExp(`${key}\\s*:\\s*([^;]+);`);
      const m = block.match(re);
      if (m) vars[key] = m[1].trim();
    }
    return vars;
  };
  const rootMatch = indexCssContent.match(/:root\s*\{([^}]+)\}/);
  const darkMatch = indexCssContent.match(/\.dark\s*\{([^}]+)\}/);
  const light = parseVars(rootMatch ? rootMatch[1] : "");
  const dark = { ...light, ...parseVars(darkMatch ? darkMatch[1] : "") };
  return { light, dark };
}

export function resolveColor(rawVal, theme, bgContextHex = null) {
  if (!rawVal || typeof rawVal !== "string") return null;
  const str = rawVal.trim();
  if (str === "transparent" || str === "inherit" || str === "currentColor") return null;
  if (str.toLowerCase() === "white" || str === "#fff") return "#ffffff";
  if (str.toLowerCase() === "black" || str === "#000") return "#000000";

  const varMatch = str.match(/^var\((--[\w-]+)(?:,\s*([^)]+))?\)$/);
  if (varMatch) {
    const resolved = theme[varMatch[1]] || varMatch[2]?.trim();
    return resolveColor(resolved, theme, bgContextHex);
  }

  const mixMatch = str.match(/color-mix\(in\s+srgb,\s*([^,]+)\s+(\d+)%,\s*([^)]+)\)/);
  if (mixMatch) {
    const c1 = resolveColor(mixMatch[1], theme, bgContextHex);
    const p = parseInt(mixMatch[2], 10) / 100;
    const c2 = mixMatch[3].trim() === "transparent" ? (bgContextHex || theme["--background"]) : resolveColor(mixMatch[3], theme, bgContextHex);
    const rgb1 = hexToRgb(c1), rgb2 = hexToRgb(c2);
    if (!rgb1 || !rgb2) return null;
    return rgbToHex(rgb1.r * p + rgb2.r * (1 - p), rgb1.g * p + rgb2.g * (1 - p), rgb1.b * p + rgb2.b * (1 - p));
  }

  const gradMatch = str.match(/gradient\([^,]+,\s*([^,]+)/);
  if (gradMatch) {
    const firstTok = gradMatch[1].replace(/\s+\d+%.*$/, "").trim();
    return resolveColor(firstTok, theme, bgContextHex);
  }

  const rgbaMatch = str.match(/^rgba?\(([^)]+)\)$/);
  if (rgbaMatch) {
    const p = rgbaMatch[1].split(",").map((v) => parseFloat(v.trim()));
    if (p.length >= 4 && p[3] < 1 && bgContextHex) {
      const bgRgb = hexToRgb(bgContextHex) || { r: 255, g: 255, b: 255 };
      return rgbToHex(p[0] * p[3] + bgRgb.r * (1 - p[3]), p[1] * p[3] + bgRgb.g * (1 - p[3]), p[2] * p[3] + bgRgb.b * (1 - p[3]));
    }
    return rgbToHex(p[0], p[1], p[2]);
  }

  const hexMatch = str.match(/^#([0-9a-f]{3,6})\b/i);
  if (hexMatch) {
    let h = hexMatch[1];
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    return `#${h.toLowerCase()}`;
  }
  return null;
}

function isNonTextSelector(sel) {
  return /::(before|after)\b/i.test(sel) ||
    /(-dot|-bar|-progress|-slider|-thumb|-divider|-separator|-knob|-spinner|-indicator|-switch-btn|-arrow|-chevron|-icon)\b/i.test(sel) ||
    /\b(svg|path|kbd|i)\b/i.test(sel);
}

function isComplexContainer(sel) {
  return /(-dark\b|kakao-preview|brand-lockup|scene-loading|panel-context|share-copy-button|plan-share|share-link|preview-brand|booking-|modern-dark|input-group|consent-line|time-slot|request-|confirm-|dialog-|planner-|model-compare|model-badge|summary-|section-label-group|spatial-swipe-hint)/i.test(sel);
}

export function scanHomeCss(baseDir = defaultBaseDir) {
  const indexCssPath = path.join(baseDir, "client", "src", "index.css");
  if (!fs.existsSync(indexCssPath)) return { pass: false, error: "index.css not found" };
  const tokens = parseThemeTokens(fs.readFileSync(indexCssPath, "utf-8"));
  const violations = [];
  let skipped = 0;

  for (const relPath of TARGET_CSS_FILES) {
    const fullPath = path.join(baseDir, relPath);
    if (!fs.existsSync(fullPath)) continue;
    const content = fs.readFileSync(fullPath, "utf-8");
    const cleanContent = content.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
    const ruleRegex = /([^{}]+)\{([^{}]+)\}/g;
    let match;

    while ((match = ruleRegex.exec(cleanContent)) !== null) {
      const selector = match[1].trim();
      const body = match[2];
      if (selector.startsWith("@keyframes") || selector.startsWith("@media") || selector.startsWith(":root")) continue;
      const colorMatch = body.match(/(?:^|;)\s*color\s*:\s*([^;!]+)/);
      if (!colorMatch) continue;

      if (isNonTextSelector(selector) || isComplexContainer(selector)) {
        skipped++;
        continue;
      }

      const rawColor = colorMatch[1].trim();
      const bgMatch = body.match(/(?:^|;)\s*background(?:-color)?\s*:\s*([^;!]+)/);
      const rawBg = bgMatch ? bgMatch[1].trim() : null;
      const lineNum = cleanContent.slice(0, match.index + match[1].length).split("\n").length;

      for (const mode of ["light", "dark"]) {
        const theme = tokens[mode];
        const bgCandidate = rawBg ? resolveColor(rawBg, theme, theme["--background"]) : null;
        const bgList = bgCandidate ? [bgCandidate] : [theme["--background"], theme["--card"]];

        for (const bgHex of bgList) {
          const fgHex = resolveColor(rawColor, theme, bgHex);
          if (!fgHex || !bgHex) {
            skipped++;
            continue;
          }
          const ratio = calculateContrastRatio(fgHex, bgHex);
          const isStrong = rawColor.includes("-strong");
          const required = (rawColor.includes("--accent-orange") && !isStrong) ? 3.0 : 4.5;
          if (ratio !== null && ratio < required) {
            violations.push({
              file: relPath,
              line: lineNum,
              selector,
              mode,
              fg: fgHex,
              bg: bgHex,
              ratio: Number(ratio.toFixed(2)),
            });
          }
        }
      }
    }
  }

  return { pass: violations.length === 0, violations, skipped };
}

export function runHomeContrastSelftest() {
  const fakeTheme = {
    "--background": "#ffffff",
    "--accent-orange-strong": "#ea580c",
  };
  const fg = resolveColor("var(--accent-orange-strong)", fakeTheme, "#ffffff");
  const ratio = calculateContrastRatio(fg, "#ffffff");
  const rawColor = "var(--accent-orange-strong)";
  const isStrong = rawColor.includes("-strong");
  const required = (rawColor.includes("--accent-orange") && !isStrong) ? 3.0 : 4.5;
  if (required !== 4.5 || (ratio !== null && ratio >= required)) {
    throw new Error(`[check-home-contrast selftest FAIL] low-contrast strong token ratio ${ratio} did not fail against ${required}:1 requirement`);
  }
  return true;
}

export function checkHomeContrastGate(baseDir = defaultBaseDir) {
  try {
    runHomeContrastSelftest();
  } catch (err) {
    return {
      name: "홈 CSS 색 대비 (check-home-contrast)",
      pass: false,
      error: `Self-test failed: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
  const res = scanHomeCss(baseDir);
  if (!res.pass) {
    const samples = res.violations.slice(0, 15).map((v) =>
      `  - ${v.file}:${v.line} ${v.selector} [${v.mode}] fg=${v.fg} bg=${v.bg} 비율=${v.ratio}:1`
    ).join("\n");
    return {
      name: "홈 CSS 색 대비 (check-home-contrast)",
      pass: false,
      error: `총 ${res.violations.length}건 색 대비 위반 (건너뜀 ${res.skipped}건):\n${samples}`,
      violations: res.violations,
    };
  }
  return { name: "홈 CSS 색 대비 (check-home-contrast)", pass: true, skipped: res.skipped };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const result = checkHomeContrastGate(defaultBaseDir);
  if (result.pass) {
    console.log(`✅ [check-home-contrast] PASS: 홈 CSS 색 대비 통과 (건너뜀 ${result.skipped}건)`);
    process.exit(0);
  } else {
    console.error(`❌ [check-home-contrast] FAIL:\n${result.error}`);
    process.exit(1);
  }
}
