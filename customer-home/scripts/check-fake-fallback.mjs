import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultBaseDir = path.resolve(__dirname, "..");

const TARGET_DIRS = [
  "customer-home/client/src",
  "customer-home/server",
  "partners-recruiting/client/src",
  "partners-recruiting/server",
];

function getSourceFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
      files.push(...getSourceFiles(fullPath));
    } else if (entry.isFile()) {
      if (
        (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx") || entry.name.endsWith(".js") || entry.name.endsWith(".mjs")) &&
        !entry.name.endsWith(".test.ts") &&
        !entry.name.endsWith(".test.tsx") &&
        !entry.name.endsWith(".spec.ts")
      ) {
        files.push(fullPath);
      }
    }
  }
  return files;
}

export function checkFakeFallback(baseDir = defaultBaseDir) {
  const repoRoot = fs.existsSync(path.join(baseDir, "customer-home"))
    ? baseDir
    : path.resolve(baseDir, "..");
  const violations = [];

  const FALLBACK_PATTERNS = [
    {
      regex: /\?\?\s*["'`]\d+(?:분|%|원|건|명|개|시간|초|일|달|주|점|배|회)["'`]/,
      desc: "?? 뒤에 따옴표 붙은 숫자+단위 가짜 기본값",
    },
    {
      regex: /\?\?\s*["'`]\d{4,}["'`]/,
      desc: "?? 뒤에 하드코딩된 숫자 리터럴 문자열",
    },
    {
      regex: /\?\?\s*\d+\s*,\s*unit:\s*["'`]/,
      desc: "?? 숫자, unit: 단위 가짜 객체 기본값",
    },
    {
      regex: /\?\?\s*\d+\s*\}%/,
      desc: "?? 숫자}% 가짜 퍼센티지 기본값",
    },
  ];

  const FORBIDDEN_IDENTIFIERS = [
    { regex: /\bSAMPLE_\w*\b/, desc: "금지 식별자 SAMPLE_*" },
    { regex: /\bsampleData\w*\b/, desc: "금지 식별자 sampleData*" },
    { regex: /\bDEFAULT_PARTNERS\b/, desc: "금지 식별자 DEFAULT_PARTNERS" },
    { regex: /\bmockLeads\b/, desc: "금지 식별자 mockLeads" },
  ];

  const RANDOM_KPI_REGEX = /(?:rate|sla|kpi|amount|revenue|price|fee|percent|target|score|won).*(?:Math\.random\(\)|\bMath\.random\b)|(?:Math\.random\(\)|\bMath\.random\b).*(?:rate|sla|kpi|amount|revenue|price|fee|percent|target|score|won)/i;

  for (const subDir of TARGET_DIRS) {
    const dirPath = path.join(repoRoot, subDir);
    const files = getSourceFiles(dirPath);

    for (const filePath of files) {
      const relPath = path.relative(repoRoot, filePath).replace(/\\/g, "/");
      const content = fs.readFileSync(filePath, "utf-8");
      const lines = content.split("\n");

      lines.forEach((line, idx) => {
        const lineNum = idx + 1;
        const trimmed = line.trim();
        if (trimmed.startsWith("//") || trimmed.startsWith("/*") || trimmed.startsWith("*")) {
          return;
        }

        for (const pattern of FALLBACK_PATTERNS) {
          if (pattern.regex.test(line)) {
            violations.push({
              file: relPath,
              line: lineNum,
              content: trimmed,
              reason: pattern.desc,
            });
          }
        }

        for (const ident of FORBIDDEN_IDENTIFIERS) {
          if (ident.regex.test(line)) {
            violations.push({
              file: relPath,
              line: lineNum,
              content: trimmed,
              reason: ident.desc,
            });
          }
        }

        if (RANDOM_KPI_REGEX.test(line)) {
          violations.push({
            file: relPath,
            line: lineNum,
            content: trimmed,
            reason: "Math.random()을 KPI/금액/비율 변수 또는 계산식에 사용",
          });
        }
      });
    }
  }

  return violations;
}

export async function checkFakeFallbackGate(baseDir = defaultBaseDir) {
  const violations = checkFakeFallback(baseDir);
  if (violations.length === 0) {
    return {
      name: "가짜 데이터 및 하드코딩 기본값 방지 검사 (check-fake-fallback)",
      pass: true,
    };
  }

  const msg = violations
    .map((v) => `${v.file}:${v.line} - [${v.reason}] ${v.content}`)
    .join("\n");
  return {
    name: "가짜 데이터 및 하드코딩 기본값 방지 검사 (check-fake-fallback)",
    pass: false,
    error: msg,
  };
}

if (process.argv[1] && process.argv[1].endsWith("check-fake-fallback.mjs")) {
  const violations = checkFakeFallback();
  if (violations.length === 0) {
    console.log("✅ [check-fake-fallback] PASS: 가짜 데이터 및 금지 식별자가 발견되지 않았습니다.");
    process.exit(0);
  } else {
    console.error(`❌ [check-fake-fallback] FAIL: ${violations.length}건의 가짜 데이터/금지 식별자 발견:`);
    for (const v of violations) {
      console.error(`  - ${v.file}:${v.line} [${v.reason}]: ${v.content}`);
    }
    process.exit(1);
  }
}
