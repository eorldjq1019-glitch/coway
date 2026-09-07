import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_REPO_ROOT = path.resolve(__dirname, "../..");

export const ALLOWED_KEYS = new Set([
  "NODE_ENV", "CI", "VITEST", "DEV", "MODE", "BASE_URL", "PROD", "SSR"
]);

export function isAllowed(key) {
  if (ALLOWED_KEYS.has(key)) return true;
  if (key.startsWith("VERCEL")) return true;
  return false;
}

const PROC_ENV_REGEX = /process\.env(?:\?\.)?(?:\.([A-Za-z0-9_]+)|\[['"]([A-Za-z0-9_]+)['"]\]|([A-Za-z0-9_]+))/g;
const META_ENV_REGEX = /import\.meta\.env(?:\?\.)?(?:\.([A-Za-z0-9_]+)|\[['"]([A-Za-z0-9_]+)['"]\]|([A-Za-z0-9_]+))/g;

const CODE_EXTS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"]);
const SEARCH_DIRS = [
  "customer-home/server",
  "customer-home/api",
  "customer-home/shared",
  "customer-home/client/src",
  "partners-recruiting/server",
  "partners-recruiting/api",
  "partners-recruiting/shared",
  "partners-recruiting/client/src",
];

export function isTestOrIgnored(fileName) {
  return fileName.includes(".test.") || fileName.includes(".spec.") || fileName.endsWith(".d.ts");
}

export function scanSourceFiles(dirPath) {
  if (!fs.existsSync(dirPath)) return [];
  const results = [];
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === "node_modules" || entry.name === "dist" || entry.name.startsWith(".")) continue;
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...scanSourceFiles(full));
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (CODE_EXTS.has(ext) && !isTestOrIgnored(entry.name)) {
        results.push(full);
      }
    }
  }
  return results;
}

export function extractEnvKeysFromContent(content) {
  const keys = new Set();
  const lines = content.split("\n");
  for (const line of lines) {
    let m;
    while ((m = PROC_ENV_REGEX.exec(line)) !== null) {
      const k = m[1] || m[2] || m[3];
      if (k && !isAllowed(k)) keys.add(k);
    }
    while ((m = META_ENV_REGEX.exec(line)) !== null) {
      const k = m[1] || m[2] || m[3];
      if (k && !isAllowed(k)) keys.add(k);
    }
  }
  return Array.from(keys);
}

export function collectCodeEnvKeys(repoRoot = DEFAULT_REPO_ROOT) {
  const keys = new Set();
  for (const relDir of SEARCH_DIRS) {
    const fullDir = path.join(repoRoot, relDir);
    const files = scanSourceFiles(fullDir);
    for (const file of files) {
      const content = fs.readFileSync(file, "utf-8");
      const found = extractEnvKeysFromContent(content);
      for (const k of found) keys.add(k);
    }
  }
  return keys;
}

export function parseDocEnvKeys(docContent) {
  const keys = new Set();
  const lines = docContent.split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("|")) continue;
    const cells = trimmed.split("|").map((c) => c.trim()).filter(Boolean);
    if (cells.length >= 3) {
      const candidate = cells[0].replace(/[`*]/g, "").trim();
      if (candidate === "변수명" || candidate.startsWith("---")) continue;
      if (/^[A-Za-z0-9_]+$/.test(candidate)) keys.add(candidate);
    }
  }
  return keys;
}

export function checkEnvDoc(repoRoot = DEFAULT_REPO_ROOT) {
  const docPath = path.join(repoRoot, "docs/ENV_VARIABLES.md");
  if (!fs.existsSync(docPath)) {
    return { ok: false, missingInDoc: [], ghostInDoc: [], errors: ["docs/ENV_VARIABLES.md not found"] };
  }
  const docContent = fs.readFileSync(docPath, "utf-8");
  const docKeys = parseDocEnvKeys(docContent);
  const codeKeys = collectCodeEnvKeys(repoRoot);

  const missingInDoc = Array.from(codeKeys).filter((k) => !docKeys.has(k) && !isAllowed(k)).sort();
  const ghostInDoc = Array.from(docKeys).filter((k) => !codeKeys.has(k) && !isAllowed(k)).sort();

  const errors = [];
  if (missingInDoc.length > 0) {
    errors.push(`코드에 있으나 문서에 누락된 환경변수 (${missingInDoc.length}개): ${missingInDoc.join(", ")}`);
  }
  if (ghostInDoc.length > 0) {
    errors.push(`문서에 있으나 코드에 없는 유령 환경변수 (${ghostInDoc.length}개): ${ghostInDoc.join(", ")}`);
  }
  return { ok: errors.length === 0, missingInDoc, ghostInDoc, errors, codeCount: codeKeys.size, docCount: docKeys.size };
}

export async function checkEnvDocGate(baseDir = path.resolve(__dirname, "..")) {
  const repoRoot = path.resolve(baseDir, "..");
  const res = checkEnvDoc(repoRoot);
  if (res.ok) {
    return { name: "환경변수 문서 정합성 검사 (check-env-doc)", pass: true };
  }
  return { name: "환경변수 문서 정합성 검사 (check-env-doc)", pass: false, error: res.errors.join(" / ") };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const res = checkEnvDoc();
  if (res.ok) {
    console.log(`✅ [check-env-doc] PASS: 코드 환경변수(${res.codeCount}개)와 문서 표(${res.docCount}개)가 100% 일치합니다.`);
    process.exit(0);
  }
  console.error(`❌ [check-env-doc] FAIL: 환경변수 문서 불일치 발견 (${res.errors.length}건):`);
  for (const err of res.errors) console.error(`  - ${err}`);
  process.exit(1);
}
