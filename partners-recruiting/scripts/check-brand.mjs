import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const FORBIDDEN = "파트너스";

export function normalizeHtml(input) {
  if (typeof input !== "string") return "";
  // 1. Remove comments including their content
  let text = input.replace(/<!--[\s\S]*?-->/g, "");
  // 2. Preserve tag attribute values so meta/input attrs are verified
  text = text.replace(/<([a-zA-Z0-9_-]+)([^>]*)>/g, (_m, _tag, attrs) => {
    const attrValues = [];
    const attrRegex = /[\w:-]+=(?:"([^"]*)"|'([^']*)')/g;
    let m;
    while ((m = attrRegex.exec(attrs)) !== null) {
      attrValues.push(m[1] ?? m[2] ?? "");
    }
    return " " + attrValues.join(" ") + " ";
  });
  text = text.replace(/<\/[^>]*>/g, " ");
  // 3. Decode HTML entities
  text = text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => {
      try { return String.fromCodePoint(parseInt(h, 16)); } catch { return ""; }
    })
    .replace(/&#([0-9]+);/g, (_, d) => {
      try { return String.fromCodePoint(parseInt(d, 10)); } catch { return ""; }
    });
  // 4. Remove all whitespace
  return text.replace(/[\s\u00A0\u1680\u180e\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]+/g, "");
}

export function checkBrandContent(content, filename = "input") {
  const violations = [];
  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.includes(FORBIDDEN)) {
      let idx = line.indexOf(FORBIDDEN);
      while (idx !== -1) {
        const start = Math.max(0, idx - 40);
        const end = Math.min(line.length, idx + FORBIDDEN.length + 40);
        violations.push({ line: i + 1, snippet: line.slice(start, end).trim(), type: "raw" });
        idx = line.indexOf(FORBIDDEN, idx + 1);
      }
    }
  }

  const normalized = normalizeHtml(content);
  if (normalized.includes(FORBIDDEN) && violations.length === 0) {
    let idx = normalized.indexOf(FORBIDDEN);
    while (idx !== -1) {
      const start = Math.max(0, idx - 40);
      const end = Math.min(normalized.length, idx + FORBIDDEN.length + 40);
      violations.push({ line: null, snippet: normalized.slice(start, end), type: "normalized" });
      idx = normalized.indexOf(FORBIDDEN, idx + 1);
    }
  }

  return { ok: violations.length === 0, matches: violations };
}

export function collectTargetFiles(baseDir) {
  const files = [];
  const distPublicHtml = path.join(baseDir, "dist", "public", "index.html");
  const distHtml = path.join(baseDir, "dist", "index.html");
  if (fs.existsSync(distPublicHtml)) {
    files.push(distPublicHtml);
  } else if (fs.existsSync(distHtml)) {
    files.push(distHtml);
  } else {
    return { error: "빌드 산출물(dist/public/index.html 또는 dist/index.html)이 없습니다. 먼저 빌드를 실행하세요.", files: [] };
  }

  // Also check source html shell
  const clientHtml = path.join(baseDir, "client", "index.html");
  if (fs.existsSync(clientHtml)) files.push(clientHtml);

  // Check public assets
  const publicDir = path.join(baseDir, "client", "public");
  if (fs.existsSync(publicDir)) {
    const allowedExts = new Set([".xml", ".txt", ".json", ".webmanifest"]);
    const entries = fs.readdirSync(publicDir, { recursive: true, withFileTypes: true });
    for (const entry of entries) {
      if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (allowedExts.has(ext)) {
          const parentDir = entry.parentPath ?? entry.path ?? publicDir;
          files.push(path.join(parentDir, entry.name));
        }
      }
    }
  }

  return { error: null, files };
}

export function checkBrandFiles(filePaths) {
  if (!Array.isArray(filePaths) || filePaths.length === 0) {
    return {
      ok: false,
      count: 0,
      totalFiles: 0,
      error: "검사 대상 파일이 0개입니다 (FAIL: 최소 1개 이상 파일이 존재해야 합니다)",
      violationsByFile: {},
    };
  }

  let totalViolations = 0;
  const violationsByFile = {};

  for (const filePath of filePaths) {
    if (!fs.existsSync(filePath)) {
      return { ok: false, count: totalViolations, totalFiles: filePaths.length, error: `파일 미존재: ${filePath}`, violationsByFile };
    }
    const content = fs.readFileSync(filePath, "utf-8");
    const res = checkBrandContent(content, filePath);
    if (!res.ok) {
      totalViolations += res.matches.length;
      violationsByFile[filePath] = res.matches;
    }
  }

  return { ok: totalViolations === 0, count: totalViolations, totalFiles: filePaths.length, violationsByFile };
}

const isDirectRun = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isDirectRun) {
  const currentDir = process.cwd();
  const baseDir = fs.existsSync(path.join(currentDir, "dist")) ? currentDir : path.join(currentDir, "partners-recruiting");
  const collected = collectTargetFiles(baseDir);
  if (collected.error) {
    console.error(`[check-brand] 🔴 FAIL: ${collected.error}`);
    process.exit(1);
  }

  const result = checkBrandFiles(collected.files);
  if (!result.ok) {
    console.error(`[check-brand] 🔴 금지 명칭 '${FORBIDDEN}' 검출: 총 ${result.count}건 (검사 파일 ${result.totalFiles}개)`);
    for (const [file, matches] of Object.entries(result.violationsByFile)) {
      const relPath = path.relative(baseDir, file);
      console.error(`  - 파일: ${relPath} (${matches.length}건)`);
      for (let i = 0; i < matches.length; i++) {
        const m = matches[i];
        const lineInfo = m.line ? `line ${m.line}` : "normalized";
        console.error(`    [${i + 1}] (${lineInfo}) "${m.snippet}"`);
      }
    }
    process.exit(1);
  }

  console.log(`[check-brand] 금지 명칭 0건 (검사 대상 ${result.totalFiles}개 파일)`);
  process.exit(0);
}
