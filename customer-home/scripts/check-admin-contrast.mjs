import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { hexToRgb, getLuminance, calculateContrastRatio, findFilesRecursively } from "./adminContrast/colorUtils.mjs";
import { scanCssFiles, evaluateCssContent } from "./adminContrast/cssScanner.mjs";
import { scanTsxFiles, evaluateTsxContent } from "./adminContrast/tsxScanner.mjs";

export { hexToRgb, getLuminance, calculateContrastRatio };

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultBaseDir = path.resolve(__dirname, "..");

const FG_KEYS = ["text-main", "text-muted", "accent-text", "danger-text", "warning-text", "success-text"];
const BG_KEYS = ["bg", "card"];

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
  const rootMatch = cleanCss.match(/(?:^|\})\s*:root\s*\{([^}]+)\}/);
  const lightMatch = cleanCss.match(/(?:^|\})\s*\.admin-shell\s*\{([^}]+)\}/);
  const darkMatch = cleanCss.match(/\.admin-shell\.admin-shell-dark\s*\{([^}]+)\}/);
  const greenMatch = cleanCss.match(/\.admin-shell\.admin-shell-green\s*\{([^}]+)\}/);
  const rootVars = parseBlock(rootMatch ? rootMatch[1] : "");
  const shellVars = parseBlock(lightMatch ? lightMatch[1] : "");
  const lightVars = Object.assign({}, rootVars, shellVars);
  const darkVars = Object.assign({}, lightVars, parseBlock(darkMatch ? darkMatch[1] : ""));
  const result = { light: lightVars, dark: darkVars };
  if (greenMatch) {
    result.green = Object.assign({}, darkVars, parseBlock(greenMatch[1]));
  }
  return result;
}

export function evaluateContrast(themes, baselineViolations = [], options = {}) {
  const baselineSet = new Set(baselineViolations);
  const currentViolations = [];
  const skipped = [];
  const isHex = (str) => typeof str === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(str.trim());

  // 1. Theme variable matrix
  for (const [themeName, vars] of Object.entries(themes)) {
    for (const fgKey of FG_KEYS) {
      const fgVar = `--admin-${fgKey}`;
      const fgColor = vars[fgVar];
      if (!isHex(fgColor)) {
        skipped.push({ reason: `${themeName} ${fgVar}=${fgColor}` });
        continue;
      }
      for (const bgKey of BG_KEYS) {
        const bgVar = `--admin-${bgKey}`;
        const bgColor = vars[bgVar];
        if (!isHex(bgColor)) {
          skipped.push({ reason: `${themeName} ${bgVar}=${bgColor}` });
          continue;
        }
        const ratio = calculateContrastRatio(fgColor, bgColor);
        if (ratio !== null && ratio < 4.5) {
          currentViolations.push({
            id: `${themeName}|${fgKey}|${bgKey}`,
            theme: themeName,
            fgKey,
            bgKey,
            fgColor,
            bgColor,
            ratio: Number(ratio.toFixed(2)),
          });
        }
      }
    }
  }

  // 2. CSS content / files
  if (options.cssContent) {
    const res = evaluateCssContent(options.cssContent, options.filePath || "inline.css", themes);
    currentViolations.push(...res.violations);
    skipped.push(...res.skipped);
  } else if (options.cssFiles && options.baseDir) {
    const res = scanCssFiles(options.baseDir, themes, options.cssFiles);
    currentViolations.push(...res.violations);
    skipped.push(...res.skipped);
  }

  // 3. TSX content / files
  if (options.tsxContent) {
    const res = evaluateTsxContent(options.tsxContent, options.filePath || "inline.tsx", themes);
    currentViolations.push(...res.violations);
    skipped.push(...res.skipped);
  } else if (options.tsxFiles && options.baseDir) {
    const res = scanTsxFiles(options.baseDir, themes, options.tsxFiles);
    currentViolations.push(...res.violations);
    skipped.push(...res.skipped);
  }

  const newViolations = currentViolations.filter((v) => !baselineSet.has(v.id));
  return { currentViolations, newViolations, skipped };
}

export function checkAdminContrast(baseDir = defaultBaseDir, options = {}) {
  const cssPath = options.cssPath || path.join(baseDir, "client", "src", "pages", "AdminShell.css");
  const baselinePath = options.baselinePath || path.join(baseDir, "scripts", "admin-contrast-baseline.json");

  if (!fs.existsSync(cssPath)) {
    return { name: "관리자 색 대비 검사 (check-admin-contrast)", pass: false, error: `AdminShell.css 미존재: ${cssPath}` };
  }

  let cssContent = fs.readFileSync(cssPath, "utf-8");
  if (!options.cssPath) {
    const tokensPath = path.join(path.dirname(cssPath), "adminTokens.css");
    if (fs.existsSync(tokensPath)) {
      cssContent = `${fs.readFileSync(tokensPath, "utf-8")}\n${cssContent}`;
    }
  }
  const themes = parseThemeVars(cssContent);
  let baselineViolations = [];
  let deferredViolations = [];

  if (fs.existsSync(baselinePath)) {
    try {
      const raw = fs.readFileSync(baselinePath, "utf-8");
      const parsed = JSON.parse(raw);
      baselineViolations = Array.isArray(parsed.violations) ? parsed.violations : [];
      deferredViolations = Array.isArray(parsed.deferred) ? parsed.deferred : [];
    } catch (err) {
      return { name: "관리자 색 대비 검사 (check-admin-contrast)", pass: false, error: `baseline 파싱 실패: ${err.message}` };
    }
  }

  const pagesDir = path.join(baseDir, "client", "src", "pages");
  const compDir = path.join(baseDir, "client", "src", "components", "admin");

  const cssFiles = [
    ...findFilesRecursively(pagesDir, (f) => f.startsWith("Admin") && f.endsWith(".css")),
    ...findFilesRecursively(compDir, (f) => f.endsWith(".css")),
  ];

  const tsxFiles = [
    ...findFilesRecursively(pagesDir, (f) => f.startsWith("Admin") && f.endsWith(".tsx")),
    ...findFilesRecursively(compDir, (f) => f.endsWith(".tsx")),
  ];

  const allKnown = [...baselineViolations, ...deferredViolations];
  const { currentViolations, newViolations, skipped } = evaluateContrast(themes, allKnown, {
    baseDir,
    cssFiles,
    tsxFiles,
  });

  const lineSuffix = (v) => (v.lines?.length ? `:${v.lines.join(",")}` : (v.line ? `:${v.line}` : ""));

  // Verify baseline entries are all >= 3.0
  const baselineUnder3 = currentViolations.filter((v) => baselineViolations.includes(v.id) && v.ratio < 3.0);
  if (baselineUnder3.length > 0) {
    const sample = baselineUnder3.slice(0, 5).map((v) => `  - [${v.id}]${lineSuffix(v)} ratio=${v.ratio} (< 3.0)`).join("\n");
    return {
      name: "관리자 색 대비 검사 (check-admin-contrast)",
      pass: false,
      error: `대비 3.0 미만 위반은 베이스라인 등록이 금지됩니다 (${baselineUnder3.length}건 발견):\n${sample}`,
    };
  }

  console.log(`[check-admin-contrast] 스캔 완료: CSS ${cssFiles.length}개 파일, TSX ${tsxFiles.length}개 파일`);
  console.log(`[check-admin-contrast] 총 위반 ${currentViolations.length}건 (신규 ${newViolations.length}건, 베이스라인 ${baselineViolations.length}건, 이관 ${deferredViolations.length}건, 건너뜀 ${skipped.length}건)`);

  if (newViolations.length === 0) {
    return { name: "관리자 색 대비 검사 (check-admin-contrast)", pass: true };
  }

  const sample = newViolations
    .slice(0, 10)
    .map((v) => `  - [${v.id}]${lineSuffix(v)} fg=${v.fg || v.fgColor} bg=${v.bg || v.bgColor} 대비비=${v.ratio}:1`)
    .join("\n");

  return {
    name: "관리자 색 대비 검사 (check-admin-contrast)",
    pass: false,
    error: `총 ${newViolations.length}건의 신규 색 대비 위반 발견:\n${sample}`,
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
