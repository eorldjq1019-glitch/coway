import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultBaseDir = path.resolve(__dirname, "..");

const DIRECT_UNDEFINED_REGEX = /\b[\w"']+\s*:\s*undefined\s*[,}]/;
const TERNARY_UNDEFINED_REGEX = /(?<!\?)\?(?!\.|\?)[^:]*:\s*undefined/;

function getSourceFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name.startsWith(".") || entry.name === "dist") continue;
      files.push(...getSourceFiles(fullPath));
    } else if (entry.isFile()) {
      if (
        (entry.name.endsWith(".ts") || entry.name.endsWith(".js") || entry.name.endsWith(".mjs")) &&
        !entry.name.includes(".test.") &&
        !entry.name.includes(".spec.")
      ) {
        files.push(fullPath);
      }
    }
  }
  return files;
}

export function checkFirestoreUndefined(baseDir = defaultBaseDir) {
  const targetFiles = [
    ...getSourceFiles(path.join(baseDir, "server", "db")),
    path.join(baseDir, "server", "routers", "consultations.ts"),
    path.join(baseDir, "shared", "consultationCore.ts"),
  ];

  const violations = [];

  for (const filePath of targetFiles) {
    if (!fs.existsSync(filePath)) continue;
    const relPath = path.relative(baseDir, filePath).replace(/\\/g, "/");
    const content = fs.readFileSync(filePath, "utf-8");
    const lines = content.split("\n");

    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (trimmed.startsWith("//") || trimmed.startsWith("/*") || trimmed.startsWith("*")) return;

      if (DIRECT_UNDEFINED_REGEX.test(line)) {
        if (TERNARY_UNDEFINED_REGEX.test(line)) {
          // Allowed: read conversion ternary (e.g. ?.toDate ? ... : undefined)
          return;
        }
        violations.push({
          file: relPath,
          line: idx + 1,
          content: trimmed,
        });
      }
    });
  }

  return violations;
}

export async function checkFirestoreUndefinedGate(baseDir = defaultBaseDir) {
  const violations = checkFirestoreUndefined(baseDir);
  if (violations.length === 0) {
    return {
      name: "Firestore 쓰기 경로 undefined 방지 검사 (check-firestore-undefined)",
      pass: true,
    };
  }

  const msg = violations
    .map((v) => `${v.file}:${v.line} - ${v.content}`)
    .join("\n");
  return {
    name: "Firestore 쓰기 경로 undefined 방지 검사 (check-firestore-undefined)",
    pass: false,
    error: msg,
  };
}

if (process.argv[1] && process.argv[1].endsWith("check-firestore-undefined.mjs")) {
  const violations = checkFirestoreUndefined();
  if (violations.length === 0) {
    console.log("✅ [check-firestore-undefined] PASS: Firestore 쓰기 경로 내 direct undefined 0건");
    process.exit(0);
  } else {
    console.error(`❌ [check-firestore-undefined] FAIL: ${violations.length}건의 direct undefined 발견:`);
    for (const v of violations) {
      console.error(`  - ${v.file}:${v.line}: ${v.content}`);
    }
    process.exit(1);
  }
}
