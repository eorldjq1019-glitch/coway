import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultBaseDir = path.resolve(__dirname, "..");

const TARGET_DIR = "client/src";
const NULL_MONEY_REGEX = /\.monthlyFee\??\.toLocaleString\(|\bfee\.toLocaleString\(/;

// Legacy / out-of-scope files not owned by HOTFIX21
const IGNORED_FILES = new Set([
  "client/src/pages/AdminSceneEditor.tsx",
  "client/src/components/admin/AdminLeadDetailDrawer.tsx",
  "client/src/components/admin/pricing/AdminPricingHistory.tsx",
  "client/src/components/home/1an/MobileProductModelSheetDetail.tsx",
  "client/src/lib/ctiSalesCopilotCalc.ts",
  "client/src/lib/quoteImage.ts",
]);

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
        !entry.name.endsWith(".spec.ts") &&
        !entry.name.endsWith(".spec.tsx")
      ) {
        files.push(fullPath);
      }
    }
  }
  return files;
}

export function checkNullMoney(baseDir = defaultBaseDir) {
  const dirPath = path.join(baseDir, TARGET_DIR);
  const files = getSourceFiles(dirPath);
  const violations = [];

  for (const filePath of files) {
    const relPath = path.relative(baseDir, filePath).replace(/\\/g, "/");
    if (IGNORED_FILES.has(relPath)) continue;

    const content = fs.readFileSync(filePath, "utf-8");
    const lines = content.split("\n");

    lines.forEach((line, idx) => {
      const lineNum = idx + 1;
      const trimmed = line.trim();
      if (trimmed.startsWith("//") || trimmed.startsWith("/*") || trimmed.startsWith("*")) {
        return;
      }

      if (NULL_MONEY_REGEX.test(line)) {
        violations.push({
          file: relPath,
          line: lineNum,
          content: trimmed,
        });
      }
    });
  }

  return violations;
}

export async function checkNullMoneyGate(baseDir = defaultBaseDir) {
  const violations = checkNullMoney(baseDir);
  if (violations.length === 0) {
    return {
      name: "월 렌탈료 null 가드 미흡 toLocaleString 호출 방지 검사 (check-null-money)",
      pass: true,
    };
  }

  const msg = violations
    .map((v) => `${v.file}:${v.line} - ${v.content}`)
    .join("\n");
  return {
    name: "월 렌탈료 null 가드 미흡 toLocaleString 호출 방지 검사 (check-null-money)",
    pass: false,
    error: msg,
  };
}

if (process.argv[1] && process.argv[1].endsWith("check-null-money.mjs")) {
  const violations = checkNullMoney();
  if (violations.length === 0) {
    console.log("✅ [check-null-money] PASS: client/src 내 unguarded monthlyFee.toLocaleString 호출 0건");
    process.exit(0);
  } else {
    console.error(`❌ [check-null-money] FAIL: ${violations.length}건의 잠재적 null 크래시 위험 호출 발견:`);
    for (const v of violations) {
      console.error(`  - ${v.file}:${v.line}: ${v.content}`);
    }
    process.exit(1);
  }
}
