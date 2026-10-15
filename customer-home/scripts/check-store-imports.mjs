import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultBaseDir = path.resolve(__dirname, "..");

const FORBIDDEN_REGEX = /\b(minMonthlyFee|computeCartTotals|cartQuote)\b/;

function stripCommentsKeepLines(content) {
  let inString = null;
  let inBlockComment = false;
  let inLineComment = false;
  const chars = content.split("");
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    const next = chars[i + 1];
    if (inBlockComment) {
      if (c === "*" && next === "/") {
        inBlockComment = false;
        chars[i] = " ";
        chars[i + 1] = " ";
        i++;
      } else if (c !== "\n") {
        chars[i] = " ";
      }
      continue;
    }
    if (inLineComment) {
      if (c === "\n") {
        inLineComment = false;
      } else {
        chars[i] = " ";
      }
      continue;
    }
    if (inString) {
      if (c === "\\") {
        i++;
      } else if (c === inString) {
        inString = null;
      }
      continue;
    }
    if (c === "/" && next === "*") {
      inBlockComment = true;
      chars[i] = " ";
      chars[i + 1] = " ";
      i++;
    } else if (c === "/" && next === "/") {
      inLineComment = true;
      chars[i] = " ";
      chars[i + 1] = " ";
      i++;
    } else if (c === '"' || c === "'" || c === "`") {
      inString = c;
    }
  }
  return chars.join("");
}

function findFiles(dir, filterFn, out = []) {
  if (!fs.existsSync(dir)) return out;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const ent of entries) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      findFiles(full, filterFn, out);
    } else if (ent.isFile() && filterFn(ent.name, full)) {
      out.push(full);
    }
  }
  return out;
}

export function checkStoreImports(baseDir = defaultBaseDir) {
  const errors = [];
  const storeDir = path.join(baseDir, "client/src/store");
  const files = findFiles(storeDir, (name) => {
    return /\.(tsx?|jsx?|mjs)$/.test(name) && !name.includes(".test.") && !name.includes(".spec.");
  });

  const importRegex = /(?:^|\s|;)(import\s+(?:type\s+)?[\s\S]*?from\s+['"][^'"]+['"]|import\s+['"][^'"]+['"]|import\s*\([^)]+\))/g;

  for (const file of files) {
    const raw = fs.readFileSync(file, "utf-8");
    const stripped = stripCommentsKeepLines(raw);
    const rel = path.relative(baseDir, file).replace(/\\/g, "/");

    let match;
    importRegex.lastIndex = 0;
    while ((match = importRegex.exec(stripped)) !== null) {
      const stmt = match[1];
      const found = stmt.match(FORBIDDEN_REGEX);
      if (found) {
        const lineNum = stripped.slice(0, match.index).split("\n").length;
        errors.push(`${rel}:${lineNum}: 금지된 import 심볼/경로 '${found[1]}' 발견`);
      }
    }
  }

  return {
    pass: errors.length === 0,
    errors,
    checkedCount: files.length,
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const result = checkStoreImports();
  if (result.pass) {
    console.log(`✅ [check-store-imports] PASS (${result.checkedCount}개 파일 검사 완료, 금지 import 0건)`);
    process.exit(0);
  } else {
    console.error(`❌ [check-store-imports] FAIL: 금지 import ${result.errors.length}건 발견:`);
    for (const err of result.errors) console.error(`  - ${err}`);
    process.exit(1);
  }
}
