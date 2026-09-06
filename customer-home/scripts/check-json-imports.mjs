import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultBaseDir = path.resolve(__dirname, "..");

const TARGET_DIRS = ["server", "shared", "api"];

function getTsFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
      files.push(...getTsFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith(".ts")) {
      files.push(fullPath);
    }
  }
  return files;
}

export function checkJsonImports(baseDir = defaultBaseDir) {
  const violations = [];

  for (const subDir of TARGET_DIRS) {
    const dirPath = path.join(baseDir, subDir);
    const files = getTsFiles(dirPath);

    for (const filePath of files) {
      const relPath = path.relative(baseDir, filePath).replace(/\\/g, "/");
      const content = fs.readFileSync(filePath, "utf-8");

      // Match import statements importing a .json file
      // e.g. import ... from "...*.json" with { type: "json" }
      const importRegex = /(?:^|\n)[ \t]*(import\b(?:(?!import\b|;)[\s\S])*?['"][^'"]*?\.json['"](?:\s*with\s*\{[^}]*\})?\s*;?)/g;

      let match;
      while ((match = importRegex.exec(content)) !== null) {
        const stmt = match[1];
        const hasJsonType = /with\s*\{\s*type:\s*["']json["']\s*\}/.test(stmt);
        if (!hasJsonType) {
          const matchIndex = match.index + match[0].indexOf(stmt);
          const line = content.substring(0, matchIndex).split("\n").length;
          violations.push({
            file: relPath,
            line,
            statement: stmt.trim().replace(/\s+/g, " "),
          });
        }
      }
    }
  }

  return violations;
}

export async function checkJsonImportsGate(baseDir = defaultBaseDir) {
  const violations = checkJsonImports(baseDir);
  if (violations.length === 0) {
    return {
      name: "서버/공유 ESM JSON import 속성 검사 (check-json-imports)",
      pass: true,
    };
  }

  const msg = violations
    .map((v) => `${v.file}:${v.line} (${v.statement}) missing with { type: "json" }`)
    .join("\n");
  return {
    name: "서버/공유 ESM JSON import 속성 검사 (check-json-imports)",
    pass: false,
    error: msg,
  };
}

if (process.argv[1] && process.argv[1].endsWith("check-json-imports.mjs")) {
  const violations = checkJsonImports();
  if (violations.length === 0) {
    console.log("✅ [check-json-imports] PASS: 모든 서버/공유 JSON import에 with { type: \"json\" } 속성이 준수되었습니다.");
    process.exit(0);
  } else {
    console.error("❌ [check-json-imports] FAIL: JSON import 속성 누락 발견:");
    for (const v of violations) {
      console.error(`  - ${v.file}:${v.line}: ${v.statement}`);
    }
    process.exit(1);
  }
}
