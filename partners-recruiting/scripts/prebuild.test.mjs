import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const partnersRoot = path.resolve(__dirname, "..");

console.log("🧪 [prebuild.test] Starting prebuild isolation test...");

// 1. Create a temporary directory outside the repo
const tempBase = fs.mkdtempSync(path.join(os.tmpdir(), "partners-isolated-"));
const isolatedPartners = path.join(tempBase, "partners-recruiting");

try {
  // 2. Copy partners-recruiting to the isolated temporary directory (without node_modules, .git, dist)
  fs.cpSync(partnersRoot, isolatedPartners, {
    recursive: true,
    filter: (src) => {
      const rel = path.relative(partnersRoot, src);
      if (rel.startsWith("node_modules") || rel.startsWith(".git") || rel.startsWith("dist")) {
        return false;
      }
      return true;
    },
  });

  const isolatedScript = path.join(isolatedPartners, "scripts", "copy-shared.mjs");
  const isolatedManifest = path.join(isolatedPartners, "shared", "productImageManifest.json");

  // Verify that customer-home does NOT exist in tempBase
  const parentCustomerHome = path.join(tempBase, "customer-home");
  assert.equal(fs.existsSync(parentCustomerHome), false, "Parent customer-home must not exist in isolated context");

  // Case 1: Committed copy exists in partners-recruiting/shared
  assert.equal(fs.existsSync(isolatedManifest), true, "Committed productImageManifest.json must exist in isolated partners");

  execFileSync(process.execPath, [isolatedScript], {
    cwd: isolatedPartners,
    encoding: "utf8",
  });
  console.log("  ✅ Case 1 passed: exit 0 when customer-home is missing but committed copy exists.");
  assert.equal(fs.existsSync(isolatedManifest), true, "Manifest copy must still exist after copy-shared.mjs run");

  // Case 2: Committed copy is removed -> both source and copy missing -> must exit 1
  fs.unlinkSync(isolatedManifest);
  assert.equal(fs.existsSync(isolatedManifest), false, "Manifest copy must be deleted for Case 2");

  let case2FailedAsExpected = false;
  try {
    execFileSync(process.execPath, [isolatedScript], {
      cwd: isolatedPartners,
      encoding: "utf8",
      stdio: "pipe",
    });
  } catch (err) {
    case2FailedAsExpected = true;
    const status = (err && typeof err === "object" && "status" in err) ? err.status : null;
    assert.equal(status, 1, `Expected exit code 1 when copy is missing, got ${status}`);
  }
  assert.equal(case2FailedAsExpected, true, "execFileSync must throw with exit code 1 when manifest is missing");
  console.log("  ✅ Case 2 passed: exit 1 when both source and copy are missing.");

  console.log("🎉 [prebuild.test] All isolation tests passed successfully!");
} finally {
  // Clean up
  try {
    fs.rmSync(tempBase, { recursive: true, force: true });
  } catch (err) {
    console.warn("⚠️ Failed to clean up temporary directory:", tempBase, err);
  }
}
