import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_REPO_ROOT = path.resolve(__dirname, "../..");
const SEARCH_DIRS = ["customer-home/client/src", "customer-home/server", "partners-recruiting/client/src", "partners-recruiting/server"];
const CODE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json", ".html", ".css"]);

function getAllSourceFiles(dirPath) {
  if (!fs.existsSync(dirPath)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) results.push(...getAllSourceFiles(fullPath));
    else if (entry.isFile() && CODE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) results.push(fullPath);
  }
  return results;
}

function countFilesRecursive(dirPath) {
  if (!fs.existsSync(dirPath)) return 0;
  let count = 0;
  for (const ent of fs.readdirSync(dirPath, { withFileTypes: true })) {
    if (ent.name === "node_modules" || ent.name.startsWith(".")) continue;
    const full = path.join(dirPath, ent.name);
    if (ent.isDirectory()) count += countFilesRecursive(full);
    else if (ent.isFile()) count++;
  }
  return count;
}

function doesFileExportSymbol(filePath, symbol) {
  try {
    const content = fs.readFileSync(filePath, "utf-8");
    const exportRegexes = [
      new RegExp(`export\\s+(default\\s+)?(async\\s+)?(function|class|const|let|var|type|interface|enum)\\s+${symbol}\\b`),
      new RegExp(`export\\s*\\{[^}]*\\b${symbol}\\b`),
      new RegExp(`export\\s+default\\s+${symbol}\\b`),
    ];
    return exportRegexes.some((re) => re.test(content));
  } catch { return false; }
}

export function runCheck(id, options = {}) {
  const repoRoot = options.repoRoot || DEFAULT_REPO_ROOT;
  const artifactsPath = options.artifactsPath || path.join(repoRoot, "_prod_batches/ARTIFACTS.json");
  if (!fs.existsSync(artifactsPath)) return { exitCode: 2, errors: [`ARTIFACTS.json not found at: ${artifactsPath}`] };

  let spec;
  try { spec = JSON.parse(fs.readFileSync(artifactsPath, "utf-8")); }
  catch (err) { return { exitCode: 2, errors: [`Failed to parse ARTIFACTS.json: ${err.message}`] }; }

  const batchSpec = spec[id];
  if (!batchSpec) return { exitCode: 2, errors: [`ID "${id}" not found in ARTIFACTS.json.`] };

  const errors = [];
  const files = batchSpec.files || [], grep = batchSpec.grep || [], wired = batchSpec.wired || [];
  const absent = batchSpec.absent || [], maxLines = batchSpec.maxLines || [], minCount = batchSpec.minCount || [];

  for (const relFile of files) {
    if (!fs.existsSync(path.join(repoRoot, relFile))) errors.push(`[FILES] Missing required file: ${relFile}`);
  }
  for (const [relFile, regexPattern] of grep) {
    const fullPath = path.join(repoRoot, relFile);
    if (!fs.existsSync(fullPath)) { errors.push(`[GREP] Target file missing: ${relFile}`); continue; }
    if (!new RegExp(regexPattern).test(fs.readFileSync(fullPath, "utf-8"))) {
      errors.push(`[GREP] Pattern /${regexPattern}/ not found in ${relFile}`);
    }
  }

  if (wired.length > 0) {
    const allSearchFiles = [];
    for (const relDir of SEARCH_DIRS) allSearchFiles.push(...getAllSourceFiles(path.join(repoRoot, relDir)));
    for (const item of wired) {
      const isObj = typeof item === "object" && item !== null;
      const symbol = isObj ? item.symbol : item;
      const triggerPattern = isObj && item.trigger ? item.trigger : null;
      const symRegex = new RegExp(`\\b${symbol}\\b`), triggerRegex = triggerPattern ? new RegExp(triggerPattern) : null;
      let foundUse = false, foundTrigger = !triggerRegex;

      for (const filePath of allSearchFiles) {
        if (/\.(test|spec)\.[a-z0-9]+$/i.test(path.basename(filePath))) continue;
        try {
          const content = fs.readFileSync(filePath, "utf-8");
          if (!foundUse && !doesFileExportSymbol(filePath, symbol) && symRegex.test(content)) foundUse = true;
          if (triggerRegex && !foundTrigger && triggerRegex.test(content)) foundTrigger = true;
          if (foundUse && foundTrigger) break;
        } catch {}
      }
      if (!foundUse) errors.push(`[WIRED] Symbol "${symbol}" is not imported/used in any non-exporting, non-test source file.`);
      if (!foundTrigger) errors.push(`[WIRED] Trigger pattern /${triggerPattern}/ for symbol "${symbol}" was not found in any non-test source file.`);
    }
  }

  for (const relFile of absent) {
    if (fs.existsSync(path.join(repoRoot, relFile))) errors.push(`[ABSENT] Must not exist: ${relFile}`);
  }
  for (const [relFile, max] of maxLines) {
    const fullPath = path.join(repoRoot, relFile);
    if (!fs.existsSync(fullPath)) { errors.push(`[MAXLINES] Target file missing: ${relFile}`); continue; }
    const count = fs.readFileSync(fullPath, "utf-8").replace(/\r?\n$/, "").split("\n").length;
    if (count > max) errors.push(`[MAXLINES] ${relFile} has ${count} lines > ${max}`);
  }
  for (const [relDir, min] of minCount) {
    const count = countFilesRecursive(path.join(repoRoot, relDir));
    if (count < min) errors.push(`[MINCOUNT] ${relDir} has ${count} files < ${min}`);
  }

  return errors.length > 0 ? { exitCode: 1, errors } : { exitCode: 0, errors: [] };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const id = process.argv[2];
  if (!id) { console.error("Usage: node scripts/check-artifacts.mjs <BATCH_ID>"); process.exit(2); }
  const result = runCheck(id);
  if (result.exitCode === 0) {
    console.log(`✅ [check-artifacts] Batch ${id}: PASS (files, grep, wired, absent, maxLines, minCount verified)`);
    process.exit(0);
  }
  console.error(`❌ [check-artifacts] Batch ${id}: FAIL with ${result.errors.length} error(s):`);
  for (const err of result.errors) console.error(`  - ${err}`);
  process.exit(result.exitCode);
}
