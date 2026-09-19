import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.resolve(__dirname, "../..");
const DEFAULT_FACTS_PATH = path.resolve(APP_DIR, "_prod_batches/ADMIN_FULL_QA_20260918/facts-q5.json");
const EXPECTED_PATH = path.resolve(APP_DIR, "_prod_batches/ADMIN_FULL_QA_20260918/expected.json");
const PKG_PATH = path.resolve(APP_DIR, "package.json");

export function extractDescribeNames(vitestReport) {
  const describes = new Set();
  const testResults = vitestReport.testResults || [];
  for (const suite of testResults) {
    for (const test of suite.assertionResults || []) {
      if (test.ancestorTitles && test.ancestorTitles[0]) {
        describes.add(test.ancestorTitles[0]);
      }
    }
  }
  return describes;
}

export function validateIntegrationReport(reportJson, expectedList, pkgContent) {
  const errors = [];

  const testScript = pkgContent.scripts?.["test:integration"] || "";
  if (testScript.includes("passWithNoTests")) {
    errors.push("package.json test:integration must not contain passWithNoTests");
  }

  const numFailed = reportJson.numFailedTests || 0;
  const numPending = reportJson.numPendingTests || 0;

  if (numFailed > 0) {
    errors.push(`numFailedTests (${numFailed}) > 0`);
  }
  if (numPending > 0) {
    errors.push(`numPendingTests/skipped (${numPending}) > 0`);
  }

  const describes = extractDescribeNames(reportJson);
  const expectedSet = new Set(expectedList);

  for (const exp of expectedSet) {
    if (!describes.has(exp)) {
      errors.push(`Missing expected integration describe: "${exp}"`);
    }
  }
  for (const desc of describes) {
    if (!expectedSet.has(desc)) {
      errors.push(`Unexpected describe in integration report: "${desc}"`);
    }
  }

  return { pass: errors.length === 0, errors };
}

export function runSelftest() {
  const dummyExpected = ["router.mutation1", "router.mutation2", "router.mutation3"];
  const dummyPkg = { scripts: { "test:integration": "vitest run --config vitest.integration.config.ts" } };

  const fake1 = {
    numFailedTests: 0,
    numPendingTests: 0,
    testResults: [{ assertionResults: [{ ancestorTitles: ["router.mutation1"], status: "passed" }] }],
  };
  const res1 = validateIntegrationReport(fake1, dummyExpected, dummyPkg);
  if (res1.pass) throw new Error("Selftest 1 failed: missing describe did not fail validation");

  const fake2 = {
    numFailedTests: 0,
    numPendingTests: 1,
    testResults: dummyExpected.map((d) => ({
      assertionResults: [{ ancestorTitles: [d], status: "passed" }],
    })),
  };
  const res2 = validateIntegrationReport(fake2, dummyExpected, dummyPkg);
  if (res2.pass) throw new Error("Selftest 2 failed: pending/skip > 0 did not fail validation");

  const fake3 = {
    numFailedTests: 1,
    numPendingTests: 0,
    testResults: dummyExpected.map((d) => ({
      assertionResults: [{ ancestorTitles: [d], status: "passed" }],
    })),
  };
  const res3 = validateIntegrationReport(fake3, dummyExpected, dummyPkg);
  if (res3.pass) throw new Error("Selftest 3 failed: fail > 0 did not fail validation");

  const validFake = {
    numFailedTests: 0,
    numPendingTests: 0,
    testResults: dummyExpected.map((d) => ({
      assertionResults: [{ ancestorTitles: [d], status: "passed" }],
    })),
  };
  const resValid = validateIntegrationReport(validFake, dummyExpected, dummyPkg);
  if (!resValid.pass) throw new Error(`Selftest valid case failed: ${resValid.errors.join(", ")}`);

  console.log("✅ [check-integration] selftest passed (3 fake JSON cases properly failed)");
}

export function main() {
  const args = process.argv.slice(2);
  if (args.includes("--selftest")) {
    runSelftest();
    process.exit(0);
  }

  const outIdx = args.indexOf("--out");
  const rawOut = outIdx >= 0 ? path.resolve(APP_DIR, args[outIdx + 1]) : DEFAULT_FACTS_PATH;
  const factsPath = rawOut.endsWith(".json")
    ? rawOut.slice(0, -5) + ".integration.json"
    : rawOut + ".integration.json";

  fs.mkdirSync(path.dirname(factsPath), { recursive: true });

  console.log(`[check-integration] Running test:integration -> ${factsPath}`);
  const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
  spawnSync(
    npmCmd,
    ["run", "test:integration", "--", "--reporter=json", `--outputFile=${factsPath}`],
    {
      cwd: APP_DIR,
      env: {
        ...process.env,
        SUPABASE_URL: "",
        SUPABASE_SERVICE_ROLE_KEY: "",
        R2_ACCOUNT_ID: "",
        R2_ACCESS_KEY_ID: "",
        R2_SECRET_ACCESS_KEY: "",
        R2_PUBLIC_URL: "",
        UPSTASH_REDIS_REST_URL: "",
        UPSTASH_REDIS_REST_TOKEN: "",
      },
      stdio: "inherit",
      shell: true,
    }
  );

  if (!fs.existsSync(factsPath)) {
    console.error(`❌ [check-integration] Output facts file not found: ${factsPath}`);
    process.exit(1);
  }

  let reportJson;
  try {
    reportJson = JSON.parse(fs.readFileSync(factsPath, "utf8"));
  } catch (err) {
    console.error(`❌ [check-integration] Failed to parse facts JSON: ${err.message}`);
    process.exit(1);
  }

  const expectedJson = JSON.parse(fs.readFileSync(EXPECTED_PATH, "utf8"));
  const expectedList = expectedJson.groups?.integration || [];
  const pkgJson = JSON.parse(fs.readFileSync(PKG_PATH, "utf8"));

  const { pass, errors } = validateIntegrationReport(reportJson, expectedList, pkgJson);

  if (!pass) {
    console.error("❌ [check-integration] Validation FAIL:");
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }

  const describes = extractDescribeNames(reportJson);
  console.log(`[check-integration] Verified ${describes.size}/${expectedList.length} describe blocks (skipped: ${reportJson.numPendingTests || 0}, failed: ${reportJson.numFailedTests || 0})`);
  console.log(`✅ [check-integration] PASS: all ${describes.size}/${expectedList.length} integration mutations verified in ${factsPath}`);
  const summary = {
    total: expectedList.length,
    pass: describes.size,
    fail: reportJson.numFailedTests || 0,
    skipped: reportJson.numPendingTests || 0,
    describes: Array.from(describes),
  };
  console.log(`[check-integration] SUMMARY ${JSON.stringify(summary)}`);
  process.exit(0);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main();
}
