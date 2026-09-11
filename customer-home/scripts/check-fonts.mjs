import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultBaseDir = path.resolve(__dirname, "..");

export const SYSTEM_GENERICS = new Set([
  "serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui", "ui-serif", "ui-sans-serif",
  "ui-monospace", "ui-rounded", "emoji", "math", "fangsong", "inherit", "initial", "unset", "revert",
  "revert-layer", "-apple-system", "blinkmacsystemfont", "segoe ui", "roboto", "helvetica neue",
  "noto sans", "arial", "times new roman", "times", "georgia", "cambria", "consolas", "menlo",
  "monaco", "courier new", "liberation mono", "plus jakarta sans",
]);

const toEpoch = (v) => (typeof v === "number" ? v : v instanceof Date ? v.getTime() : !isNaN(Number(v)) ? Number(v) : new Date(v).getTime() || 0);
const fmtTime = (v) => (typeof v === "string" && isNaN(Number(v)) ? v : new Date(toEpoch(v)).toLocaleString("sv"));

function collectCssFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory() && entry.name !== "node_modules" && entry.name !== "dist") {
      results.push(...collectCssFiles(full));
    } else if (entry.isFile() && entry.name.endsWith(".css")) {
      results.push(full);
    }
  }
  return results;
}

export function verifyFonts({ html = "", css = "", fontFiles = [], licenseFiles = [] } = {}) {
  const errors = [];
  const externalPattern = /fonts\.googleapis\.com|fonts\.gstatic\.com|\/\/cdn\./i;
  if (externalPattern.test(html) || externalPattern.test(css)) {
    errors.push("외부 폰트 URL(Google Fonts/CDN) 검출: CSP 위반 방지를 위해 자체 호스팅이어야 합니다.");
  }

  const fontFaceRegex = /@font-face\s*\{([^}]+)\}/gi;
  const fontFaces = [];
  const seenFontFaces = new Set();
  const declaredFamilies = new Set();
  let match;
  while ((match = fontFaceRegex.exec(css)) !== null) {
    const block = match[1];
    const famMatch = block.match(/font-family\s*:\s*['"]?([^'";}]+?)['"]?\s*(?:;|\}|$)/i);
    const srcMatch = block.match(/src\s*:\s*[^;}]*url\(\s*['"]?([^'")]+?)['"]?\s*\)/i);
    const family = famMatch ? famMatch[1].trim() : "";
    const src = srcMatch ? srcMatch[1].trim() : "";
    if (family) declaredFamilies.add(family.toLowerCase());
    const key = `${family.toLowerCase()}::${src}`;
    if (!seenFontFaces.has(key)) { seenFontFaces.add(key); fontFaces.push({ family, src }); }
  }

  if (fontFaces.length === 0 || fontFiles.length === 0) {
    errors.push(`검사 대상 누락: @font-face ${fontFaces.length}개 / 폰트 파일 ${fontFiles.length}개 (0개면 FAIL)`);
  }

  const normalizedExisting = new Set(fontFiles.map((f) => path.basename(f).toLowerCase()));
  for (const ff of fontFaces) {
    if (!ff.src) { errors.push(`@font-face (${ff.family})에 src: url(...)이 지정되지 않았습니다.`); continue; }
    const filename = path.basename(ff.src.split(/[?#]/)[0]).toLowerCase();
    if (!normalizedExisting.has(filename)) errors.push(`@font-face src 파일 부재: ${ff.src} (파일명: ${filename})`);
  }

  const cssWithoutFontFace = css.replace(/@font-face\s*\{[^}]+\}/gi, "");
  const ffUsageRegex = /(?:font-family|--font-serif)\s*:\s*([^;!}]+)/gi;
  let usageMatch;
  while ((usageMatch = ffUsageRegex.exec(cssWithoutFontFace)) !== null) {
    const rawVal = usageMatch[1].trim();
    if (rawVal.startsWith("var(")) continue;
    for (const fam of rawVal.split(",").map((s) => s.trim().replace(/^['"]|['"]$/g, ""))) {
      if (!fam || fam.startsWith("var(")) continue;
      const lower = fam.toLowerCase();
      if (!declaredFamilies.has(lower) && !SYSTEM_GENERICS.has(lower)) {
        errors.push(`선언되지 않은 font-family 검출: '${fam}' (@font-face 및 시스템 제네릭 아님)`);
      }
    }
  }

  if (licenseFiles.length === 0) errors.push("폰트 라이선스 파일(OFL*, LICENSE*)이 0개입니다.");
  return { pass: errors.length === 0, errors, fontFaceCount: fontFaces.length, fontFileCount: fontFiles.length, licenseFileCount: licenseFiles.length };
}

export async function checkFontsGate(baseDir = defaultBaseDir, { virtualFiles, sourceMtime, distMtime } = {}) {
  const cssFiles = [];
  let cssContent = "";
  let htmlContent = "";
  const fontFilesSet = new Set();
  const licenseFilesSet = new Set();
  let hasDist = false;
  let srcMtimeVal = sourceMtime;
  let distMtimeVal = distMtime;

  if (virtualFiles) {
    for (const [fPath, content] of Object.entries(virtualFiles)) {
      const norm = fPath.replace(/\\/g, "/");
      if (norm.endsWith(".css")) {
        if (norm.includes("dist/public/assets/")) {
          hasDist = true;
          cssFiles.push(fPath);
          cssContent += content + "\n";
        } else if (norm.includes("client/src/") && !norm.includes("node_modules/")) {
          cssFiles.push(fPath);
          cssContent += content + "\n";
        }
      } else if (norm.endsWith(".html")) {
        htmlContent += content + "\n";
      } else if (/\.(woff2?|ttf|otf)$/i.test(norm)) {
        fontFilesSet.add(path.basename(norm));
      } else if (/(?:^|\/)(?:ofl|license)[^/]*$/i.test(norm)) {
        licenseFilesSet.add(path.basename(norm));
      }
    }
  } else {
    const distAssets = path.join(baseDir, "dist", "public", "assets");
    hasDist = fs.existsSync(distAssets);
    const distCss = hasDist ? fs.readdirSync(distAssets).filter((f) => f.endsWith(".css")) : [];
    for (const f of distCss) cssFiles.push(path.join(distAssets, f));
    const clientCss = collectCssFiles(path.join(baseDir, "client", "src"));
    cssFiles.push(...clientCss);

    if (srcMtimeVal === undefined) srcMtimeVal = clientCss.reduce((max, f) => Math.max(max, fs.statSync(f).mtimeMs), 0);
    if (distMtimeVal === undefined && distCss.length > 0) {
      distMtimeVal = distCss.reduce((max, f) => Math.max(max, fs.statSync(path.join(distAssets, f)).mtimeMs), 0);
    }
    if (distCss.length === 0) hasDist = false;

    cssContent = cssFiles.map((f) => fs.readFileSync(f, "utf8")).join("\n");
    for (const p of [path.join(baseDir, "client", "index.html"), path.join(baseDir, "dist", "public", "index.html")]) {
      if (fs.existsSync(p)) htmlContent += fs.readFileSync(p, "utf8") + "\n";
    }
    for (const dir of [path.join(baseDir, "client", "public", "fonts"), path.join(baseDir, "dist", "public", "fonts")]) {
      if (!fs.existsSync(dir)) continue;
      for (const name of fs.readdirSync(dir)) {
        const lower = name.toLowerCase();
        if (/\.(woff2?|ttf|otf)$/i.test(lower)) fontFilesSet.add(name);
        if (/^(ofl|license)/i.test(lower)) licenseFilesSet.add(name);
      }
    }
  }

  let freshnessMsg = "";
  if (!hasDist) {
    freshnessMsg = "빌드물 없음 — 소스만 검사";
  } else if (srcMtimeVal !== undefined && distMtimeVal !== undefined) {
    if (toEpoch(srcMtimeVal) > toEpoch(distMtimeVal)) {
      return {
        name: "폰트 자체 호스팅 및 무결성 검사 (check-fonts)",
        pass: false,
        error: `빌드물이 소스보다 오래됐습니다(소스 ${fmtTime(srcMtimeVal)} / 빌드 ${fmtTime(distMtimeVal)}). npm run build 후 다시 검사하세요.`,
        cssCount: cssFiles.length,
      };
    }
    freshnessMsg = `빌드물 최신(소스 ${fmtTime(srcMtimeVal)} <= 빌드 ${fmtTime(distMtimeVal)})`;
  }

  const result = verifyFonts({
    html: htmlContent,
    css: cssContent,
    fontFiles: Array.from(fontFilesSet),
    licenseFiles: Array.from(licenseFilesSet),
  });

  const freshnessSuffix = freshnessMsg ? `\n[신선도] ${freshnessMsg}` : "";
  if (result.pass) {
    const msg = `[check-fonts] CSS ${cssFiles.length}개 / @font-face ${result.fontFaceCount}개 / 파일 ${result.fontFileCount}개 / 라이선스 ${result.licenseFileCount}개 — 전부 실존${freshnessSuffix}`;
    return { name: "폰트 자체 호스팅 및 무결성 검사 (check-fonts)", pass: true, message: msg, cssCount: cssFiles.length, freshness: freshnessMsg };
  }
  return {
    name: "폰트 자체 호스팅 및 무결성 검사 (check-fonts)",
    pass: false,
    error: `${result.errors.join(" | ")}${freshnessSuffix}`,
    cssCount: cssFiles.length,
    freshness: freshnessMsg,
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  checkFontsGate(defaultBaseDir).then((res) => {
    if (res.pass) { console.log(`✅ PASS: ${res.message}`); process.exit(0); }
    console.error(`❌ FAIL: ${res.name}\n      ⚠️  ${res.error}`);
    process.exit(1);
  }).catch((err) => { console.error("체커 크래시:", err); process.exit(1); });
}
