import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultBaseDir = path.resolve(__dirname, "..");

const FG_KEYS = ["text-main", "text-muted", "accent-text", "danger-text", "warning-text", "success-text"];
const BG_KEYS = ["bg", "card"];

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

export function parseThemeVars(cssContent) {
  const cleanCss = cssContent.replace(/\/\*[\s\S]*?\*\//g, "");
  const parseBlock = (block) => {
    const vars = {};
    if (!block) return vars;
    const regex = /(--admin-[\w-]+)\s*:\s*([^;]+);/g;
    let match;
    while ((match = regex.exec(block)) !== null) vars[match[1]] = match[2].trim();
    return vars;
  };
  const lightMatch = cleanCss.match(/(?:^|\})\s*\.admin-shell\s*\{([^}]+)\}/);
  const darkMatch = cleanCss.match(/\.admin-shell\.admin-shell-dark\s*\{([^}]+)\}/);
  const greenMatch = cleanCss.match(/\.admin-shell\.admin-shell-green\s*\{([^}]+)\}/);
  const lightVars = parseBlock(lightMatch ? lightMatch[1] : "");
  const darkVars = Object.assign({}, lightVars, parseBlock(darkMatch ? darkMatch[1] : ""));
  const greenVars = Object.assign({}, darkVars, parseBlock(greenMatch ? greenMatch[1] : ""));
  return { light: lightVars, dark: darkVars, green: greenVars };
}

export function evaluateContrast(themes, baselineViolations = []) {
  const baselineSet = new Set(baselineViolations);
  const currentViolations = [], skipped = [];
  const isHex = (str) => typeof str === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(str.trim());

  for (const [themeName, vars] of Object.entries(themes)) {
    for (const fgKey of FG_KEYS) {
      const fgVar = `--admin-${fgKey}`, fgColor = vars[fgVar];
      if (!isHex(fgColor)) { skipped.push(`${themeName} ${fgVar}=${fgColor}`); continue; }
      for (const bgKey of BG_KEYS) {
        const bgVar = `--admin-${bgKey}`, bgColor = vars[bgVar];
        if (!isHex(bgColor)) { skipped.push(`${themeName} ${bgVar}=${bgColor}`); continue; }
        const ratio = calculateContrastRatio(fgColor, bgColor);
        if (ratio !== null && ratio < 4.5) {
          currentViolations.push({
            id: `${themeName}|${fgKey}|${bgKey}`,
            theme: themeName,
            fgKey,
            bgKey,
            fgColor,
            bgColor,
            ratio,
          });
        }
      }
    }
  }

  if (skipped.length > 0) {
    console.log(`[check-admin-contrast] 건너뛴 비-hex 변수 목록 (${skipped.length}건):`);
    for (const s of skipped) console.log(`  - ${s}`);
  }

  const newViolations = currentViolations.filter((v) => !baselineSet.has(v.id));
  return { currentViolations, newViolations, skipped };
}

export function checkAdminContrast(baseDir = defaultBaseDir, options = {}) {
  const cssPath = options.cssPath || path.join(baseDir, "client", "src", "pages", "AdminShell.css");
  const baselinePath = options.baselinePath || path.join(baseDir, "scripts", "harness", "contrast-baseline.json");

  if (!fs.existsSync(cssPath)) {
    return { name: "관리자 색 대비 검사 (check-admin-contrast)", pass: false, error: `AdminShell.css 미존재: ${cssPath}` };
  }

  const cssContent = fs.readFileSync(cssPath, "utf-8");
  const themes = parseThemeVars(cssContent);
  let baselineViolations = [];

  if (!fs.existsSync(baselinePath)) {
    const { currentViolations } = evaluateContrast(themes, []);
    const initialData = { violations: currentViolations.map((v) => v.id) };
    fs.mkdirSync(path.dirname(baselinePath), { recursive: true });
    fs.writeFileSync(baselinePath, JSON.stringify(initialData, null, 2) + "\n", "utf-8");
    console.log(`[check-admin-contrast] baseline 파일이 없어 새로 생성했습니다: ${baselinePath}`);
    return { name: "관리자 색 대비 검사 (check-admin-contrast)", pass: true };
  }

  try {
    const raw = fs.readFileSync(baselinePath, "utf-8");
    const parsed = JSON.parse(raw);
    baselineViolations = Array.isArray(parsed.violations) ? parsed.violations : [];
  } catch (err) {
    return { name: "관리자 색 대비 검사 (check-admin-contrast)", pass: false, error: `baseline 파싱 실패: ${err.message}` };
  }

  const { newViolations } = evaluateContrast(themes, baselineViolations);
  if (newViolations.length === 0) {
    return { name: "관리자 색 대비 검사 (check-admin-contrast)", pass: true };
  }

  const sample = newViolations
    .slice(0, 10)
    .map((v) => `  - [${v.id}] fg=${v.fgColor} bg=${v.bgColor} 대비비=${v.ratio.toFixed(2)}:1 (< 4.5:1)`)
    .join("\n");

  return {
    name: "관리자 색 대비 검사 (check-admin-contrast)",
    pass: false,
    error: `총 ${newViolations.length}건의 신규 색 대비 위반(대비비 < 4.5) 발견:\n${sample}`,
  };
}

export const checkAdminContrastGate = checkAdminContrast;

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const result = checkAdminContrast(defaultBaseDir);
  if (result.pass) {
    console.log("✅ [check-admin-contrast] PASS: 관리자 색 대비 검사를 통과했습니다.");
    process.exit(0);
  } else {
    console.error(`❌ [check-admin-contrast] FAIL:\n${result.error}`);
    process.exit(1);
  }
}
