import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultBaseDir = path.resolve(__dirname, "..");

// Target pricing calculation path files (owned files in lib, components/home, 1an)
const TARGET_PRICING_FILES = [
  "client/src/lib/pdfEstimateUtils.ts",
  "client/src/components/home/EstimateReceiptWidget.tsx",
  "client/src/components/home/1an/BudgetSlider.tsx",
  "client/src/lib/productPricingWarnings.ts",
  "client/src/components/home/1an/MobileProductModelSheetDetail.tsx",
  "client/src/lib/cardDiscount.ts",
  "client/src/components/portal/PortalQuoteCard.tsx",
];

// Disallowed hardcoded discount / money literals
const FORBIDDEN_MONEY_REGEX = /\b(13000|15000|180000|100000)\b/;

const ALLOWLIST_PATTERNS = [
  /\/\* allow-hardcoded-money \*\//,
];
export function checkHardcodedMoney(baseDir = defaultBaseDir) {
  const violations = [];

  for (const relPath of TARGET_PRICING_FILES) {
    const fullPath = path.join(baseDir, relPath);
    if (!fs.existsSync(fullPath)) continue;

    const content = fs.readFileSync(fullPath, "utf-8");
    const lines = content.split("\n");

    lines.forEach((line, idx) => {
      const lineNum = idx + 1;
      const trimmed = line.trim();
      if (trimmed.startsWith("//") || trimmed.startsWith("/*") || trimmed.startsWith("*")) return;
      if (ALLOWLIST_PATTERNS.some((re) => re.test(line))) return;

      const match = trimmed.match(FORBIDDEN_MONEY_REGEX);
      if (match) {
        violations.push({
          file: relPath,
          line: lineNum,
          literal: match[1],
          text: trimmed,
        });
      }
    });
  }

  return violations;
}

export async function checkHardcodedMoneyGate(baseDir = defaultBaseDir) {
  const violations = checkHardcodedMoney(baseDir);
  if (violations.length === 0) {
    return {
      name: "가격 계산 경로 하드코딩 금액 차단 (check-hardcoded-money)",
      pass: true,
    };
  }

  const sample = violations
    .slice(0, 5)
    .map((v) => `${v.file}:${v.line} -> 하드코딩 금액 [${v.literal}] 발견: "${v.text}"`)
    .join("\n");

  return {
    name: "가격 계산 경로 하드코딩 금액 차단 (check-hardcoded-money)",
    pass: false,
    error: `총 ${violations.length}건의 하드코딩 금액이 가격 계산 경로에서 발견되었습니다:\n${sample}`,
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const violations = checkHardcodedMoney(defaultBaseDir);
  if (violations.length === 0) {
    console.log("✅ [check-hardcoded-money] PASS: 가격 계산 경로에 하드코딩된 금액 리터럴이 없습니다.");
    process.exit(0);
  } else {
    console.error(`❌ [check-hardcoded-money] FAIL: ${violations.length}건의 하드코딩 금액 리터럴 발견:`);
    for (const v of violations) {
      console.error(`  - ${v.file}:${v.line} [${v.literal}]: ${v.text}`);
    }
    process.exit(1);
  }
}
