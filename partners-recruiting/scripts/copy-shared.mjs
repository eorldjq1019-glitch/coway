import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const partnersRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(partnersRoot, "..");

const srcManifest = path.join(repoRoot, "customer-home/shared/productImageManifest.json");
const destDir = path.join(partnersRoot, "shared");
const destManifest = path.join(destDir, "productImageManifest.json");

if (!fs.existsSync(destDir)) {
  fs.mkdirSync(destDir, { recursive: true });
}

if (fs.existsSync(srcManifest)) {
  fs.copyFileSync(srcManifest, destManifest);
  console.log("✅ Copied productImageManifest.json to partners-recruiting/shared");
} else if (fs.existsSync(destManifest)) {
  // existsSyncdestManifest fallback
  console.warn("⚠️ Source productImageManifest.json not found, using committed copy in partners-recruiting/shared");
  process.exit(0);
} else {
  console.error("❌ Source productImageManifest.json not found and no committed copy at:", destManifest);
  process.exit(1);
}

