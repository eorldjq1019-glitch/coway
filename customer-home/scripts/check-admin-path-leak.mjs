import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultBaseDir = path.resolve(__dirname, "..");
const defaultDistDir = path.resolve(defaultBaseDir, "dist");

function findFiles(dir, predicate, out = []) {
  if (!fs.existsSync(dir)) return out;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      findFiles(full, predicate, out);
    } else if (predicate(e.name, full)) {
      out.push(full);
    }
  }
  return out;
}

export function checkAdminPathLeak({
  baseDir = defaultBaseDir,
  distDir = defaultDistDir,
} = {}) {
  const errors = [];

  const adminPathFile = path.resolve(baseDir, "client/src/lib/adminPath.ts");
  if (!fs.existsSync(adminPathFile)) {
    return { ok: false, errors: [`[MISSING] adminPath.ts not found at ${adminPathFile}`] };
  }
  const match = fs.readFileSync(adminPathFile, "utf-8").match(/ADMIN_BASE\s*=\s*"([^"]+)"/);
  if (!match || !match[1]) {
    return { ok: false, errors: ["[PARSE_ERROR] Could not extract ADMIN_BASE from adminPath.ts"] };
  }
  const adminBase = match[1];
  const secretSlug = adminBase.replace(/^\//, "");

  const adminHtmlFiles = findFiles(distDir, (name) => name === "admin.html");
  if (adminHtmlFiles.length > 0) {
    errors.push(`[FORBIDDEN] admin.html found in dist: ${adminHtmlFiles.join(", ")}`);
  }

  const opsHtmlName = `${secretSlug}.html`;
  const rootOpsHtml = path.resolve(distDir, opsHtmlName);
  const publicOpsHtml = path.resolve(distDir, "public", opsHtmlName);
  if (!fs.existsSync(rootOpsHtml) && !fs.existsSync(publicOpsHtml)) {
    errors.push(`[MISSING] Neither ${rootOpsHtml} nor ${publicOpsHtml} exists`);
  }

  const vercelFile = path.resolve(baseDir, "vercel.json");
  if (fs.existsSync(vercelFile)) {
    try {
      const vercel = JSON.parse(fs.readFileSync(vercelFile, "utf-8"));
      const rewrites = vercel.rewrites || [];
      const exactIdx = rewrites.findIndex(
        (r) => r.source === adminBase && r.destination === `/${opsHtmlName}`
      );
      const wildcardIdx = rewrites.findIndex(
        (r) => r.source === `${adminBase}/(.*)` && r.destination === `/${opsHtmlName}`
      );
      const catchAllIdx = rewrites.findIndex((r) => r.source === "/(.*)");

      if (exactIdx === -1) errors.push(`[VERCEL] Missing rewrite for ${adminBase}`);
      if (wildcardIdx === -1) errors.push(`[VERCEL] Missing rewrite for ${adminBase}/(.*)`);
      if (catchAllIdx !== -1) {
        if (exactIdx > catchAllIdx) errors.push(`[VERCEL] Admin exact rewrite (${exactIdx}) after /(.*) (${catchAllIdx})`);
        if (wildcardIdx > catchAllIdx) errors.push(`[VERCEL] Admin wildcard rewrite (${wildcardIdx}) after /(.*) (${catchAllIdx})`);
      }
    } catch (e) {
      errors.push(`[VERCEL] Failed to parse vercel.json: ${e.message}`);
    }
  }

  const publicDir = fs.existsSync(path.resolve(distDir, "public"))
    ? path.resolve(distDir, "public")
    : distDir;

  const visitedFiles = new Set();
  const leakedFiles = [];

  function checkFileContent(filePath) {
    if (!fs.existsSync(filePath)) return null;
    const content = fs.readFileSync(filePath, "utf-8");
    if (content.includes(secretSlug)) {
      leakedFiles.push(path.relative(distDir, filePath));
    }
    return content;
  }

  function crawlJs(jsPath) {
    const norm = path.normalize(jsPath);
    if (visitedFiles.has(norm)) return;
    visitedFiles.add(norm);

    const content = checkFileContent(norm);
    if (!content) return;

    const importRegex = /(?:import\s*\(?|from\s*)["']([^"']+\.js)["']/g;
    let m;
    while ((m = importRegex.exec(content)) !== null) {
      const spec = m[1];
      const target = spec.startsWith("/")
        ? path.resolve(publicDir, spec.replace(/^\//, ""))
        : path.resolve(path.dirname(norm), spec);
      crawlJs(target);
    }
  }

  function crawlHtml(htmlPath) {
    const norm = path.normalize(htmlPath);
    if (visitedFiles.has(norm)) return;
    visitedFiles.add(norm);

    const content = checkFileContent(norm);
    if (!content) return;

    const tagRegex = /<(?:script\b[^>]*\bsrc|link\b[^>]*\bhref)=["']([^"']+)["'][^>]*>/gi;
    let tm;
    while ((tm = tagRegex.exec(content)) !== null) {
      const src = tm[1];
      if (src.endsWith(".js") || src.includes(".js?")) {
        const clean = src.split("?")[0].replace(/^\//, "");
        crawlJs(path.resolve(publicDir, clean));
      }
    }
  }

  const customerHtmls = findFiles(publicDir, (name, full) => {
    if (!name.endsWith(".html")) return false;
    return name !== opsHtmlName && !full.includes(opsHtmlName);
  });

  for (const html of customerHtmls) {
    crawlHtml(html);
  }

  if (leakedFiles.length > 0) {
    errors.push(`[LEAK] Secret "${secretSlug}" found in customer bundle: ${leakedFiles.join(", ")}`);
  }

  return { ok: errors.length === 0, errors, checkedCount: visitedFiles.size, leakedFiles };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const result = checkAdminPathLeak();
  if (!result.ok) {
    console.error("check-admin-path-leak: FAIL");
    for (const err of result.errors) console.error(`  - ${err}`);
    process.exit(1);
  }
  console.log(`check-admin-path-leak: PASS (${result.checkedCount} customer files checked, 0 leaks)`);
  process.exit(0);
}
