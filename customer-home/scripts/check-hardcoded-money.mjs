import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultBaseDir = path.resolve(__dirname, "..");

// Target pricing calculation path files (owned files in lib, components/home, 1an)
export const TARGET_PRICING_FILES = [
  "client/src/lib/pdfEstimateUtils.ts",
  "client/src/components/home/EstimateReceiptWidget.tsx",
  "client/src/components/home/1an/BudgetSlider.tsx",
  "client/src/lib/productPricingWarnings.ts",
  "client/src/components/home/1an/MobileProductModelSheetDetail.tsx",
  "client/src/lib/cardDiscount.ts",
  "client/src/components/portal/PortalQuoteCard.tsx",
  "client/src/store/storePrice.ts",
  "client/src/store/product/ProductPriceBox.tsx",
  "client/src/store/StoreProductCard.tsx",
];

// Disallowed hardcoded discount / money literals
export const FORBIDDEN_MONEY_REGEX = /\b(13000|15000|180000|100000)\b/;

export const ALLOWLIST_PATTERNS = [
  /\/\* allow-hardcoded-money \*\//,
];

function collectStoreFiles(dir, fileList = []) {
  if (!fs.existsSync(dir)) return fileList;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const ent of entries) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      collectStoreFiles(full, fileList);
    } else if (
      ent.isFile() &&
      /\.(tsx?|m?js)$/.test(ent.name) &&
      !ent.name.includes(".test.") &&
      !ent.name.includes(".spec.")
    ) {
      fileList.push(full);
    }
  }
  return fileList;
}

export function checkHardcodedMoney(baseDir = defaultBaseDir) {
  const violations = [];
  const allTargetFiles = [...TARGET_PRICING_FILES];

  // client/src/store/** 재귀 추가
  const storeDir = path.join(baseDir, "client", "src", "store");
  const storeFiles = collectStoreFiles(storeDir).map((f) =>
    path.relative(baseDir, f).replace(/\\/g, "/")
  );
  for (const sf of storeFiles) {
    if (!allTargetFiles.includes(sf)) {
      allTargetFiles.push(sf);
    }
  }

  for (const relPath of allTargetFiles) {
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

export function runHardcodedMoneySelftest() {
  const fakeSample = "const discount = 15000;";
  const match = fakeSample.match(FORBIDDEN_MONEY_REGEX);
  if (!match || match[1] !== "15000") {
    throw new Error("[check-hardcoded-money selftest FAIL] regex failed to match 15000");
  }
  return true;
}

export async function checkHardcodedMoneyGate(baseDir = defaultBaseDir) {
  try {
    runHardcodedMoneySelftest();
  } catch (err) {
    return {
      name: "가격 계산 경로 하드코딩 금액 차단 (check-hardcoded-money)",
      pass: false,
      error: `Self-test failed: ${err instanceof Error ? err.message : String(err)}`,
    };
  }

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
  try {
    runHardcodedMoneySelftest();
  } catch (e) {
    console.error("❌ [check-hardcoded-money] Selftest failed:", e);
    process.exit(1);
  }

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
