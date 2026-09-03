import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_REPO_ROOT = path.resolve(__dirname, "../..");

const SEARCH_DIRS = [
  "customer-home/client/src",
  "customer-home/server",
  "partners-recruiting/client/src",
  "partners-recruiting/server",
];

const CODE_EXTENSIONS = new Set([
  ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json", ".html", ".css",
]);

function getAllSourceFiles(dirPath) {
  if (!fs.existsSync(dirPath)) return [];
  const results = [];
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...getAllSourceFiles(fullPath));
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (CODE_EXTENSIONS.has(ext)) {
        results.push(fullPath);
      }
    }
  }
  return results;
}

function isTestFile(filePath) {
  const base = path.basename(filePath);
  return /\.(test|spec)\.[a-z0-9]+$/i.test(base);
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
  } catch {
    return false;
  }
}

export function runCheck(id, options = {}) {
  const repoRoot = options.repoRoot || DEFAULT_REPO_ROOT;
  const artifactsPath =
    options.artifactsPath || path.join(repoRoot, "_prod_batches/ARTIFACTS.json");

  if (!fs.existsSync(artifactsPath)) {
    return { exitCode: 2, errors: [`ARTIFACTS.json not found at: ${artifactsPath}`] };
  }

  let spec;
  try {
    spec = JSON.parse(fs.readFileSync(artifactsPath, "utf-8"));
  } catch (err) {
    return { exitCode: 2, errors: [`Failed to parse ARTIFACTS.json: ${err.message}`] };
  }

  const batchSpec = spec[id];
  if (!batchSpec) {
    return { exitCode: 2, errors: [`ID "${id}" not found in ARTIFACTS.json.`] };
  }

  const errors = [];
  const files = batchSpec.files || [];
  const grep = batchSpec.grep || [];
  const wired = batchSpec.wired || [];

  // 1. Files existence check
  for (const relFile of files) {
    const fullPath = path.join(repoRoot, relFile);
    if (!fs.existsSync(fullPath)) {
      errors.push(`[FILES] Missing required file: ${relFile}`);
    }
  }

  // 2. Grep regex check
  for (const [relFile, regexPattern] of grep) {
    const fullPath = path.join(repoRoot, relFile);
    if (!fs.existsSync(fullPath)) {
      errors.push(`[GREP] Target file missing: ${relFile}`);
      continue;
    }
    const content = fs.readFileSync(fullPath, "utf-8");
    const regex = new RegExp(regexPattern);
    if (!regex.test(content)) {
      errors.push(`[GREP] Pattern /${regexPattern}/ not found in ${relFile}`);
    }
  }

  // 3. Wired check: symbol must appear in non-exporting, non-test files
  if (wired.length > 0) {
    const allSearchFiles = [];
    for (const relDir of SEARCH_DIRS) {
      const fullDir = path.join(repoRoot, relDir);
      allSearchFiles.push(...getAllSourceFiles(fullDir));
    }

    for (const item of wired) {
      const isObj = typeof item === "object" && item !== null;
      const symbol = isObj ? item.symbol : item;
      const triggerPattern = isObj && item.trigger ? item.trigger : null;
      const symRegex = new RegExp(`\\b${symbol}\\b`);
      const triggerRegex = triggerPattern ? new RegExp(triggerPattern) : null;
      let foundUse = false;
      let foundTrigger = !triggerRegex;

      for (const filePath of allSearchFiles) {
        if (isTestFile(filePath)) continue;

        try {
          const content = fs.readFileSync(filePath, "utf-8");
          if (!foundUse && !doesFileExportSymbol(filePath, symbol)) {
            if (symRegex.test(content)) {
              foundUse = true;
            }
          }
          if (triggerRegex && !foundTrigger) {
            if (triggerRegex.test(content)) {
              foundTrigger = true;
            }
          }
          if (foundUse && foundTrigger) {
            break;
          }
        } catch {
          // ignore unreadable
        }
      }

      if (!foundUse) {
        errors.push(
          `[WIRED] Symbol "${symbol}" is not imported/used in any non-exporting, non-test source file.`
        );
      }
      if (!foundTrigger) {
        errors.push(
          `[WIRED] Trigger pattern /${triggerPattern}/ for symbol "${symbol}" was not found in any non-test source file.`
        );
      }
    }
  }

  if (errors.length > 0) {
    return { exitCode: 1, errors };
  }

  return { exitCode: 0, errors: [] };
}

// CLI execution
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const id = process.argv[2];
  if (!id) {
    console.error("Usage: node scripts/check-artifacts.mjs <BATCH_ID>");
    process.exit(2);
  }

  const result = runCheck(id);
  if (result.exitCode === 0) {
    console.log(`✅ [check-artifacts] Batch ${id}: PASS (all files, grep, and wired symbols verified)`);
    process.exit(0);
  } else {
    console.error(`❌ [check-artifacts] Batch ${id}: FAIL with ${result.errors.length} error(s):`);
    for (const err of result.errors) {
      console.error(`  - ${err}`);
    }
    process.exit(result.exitCode);
  }
}
