import fs from "fs";
import path from "path";

const assetsDir = path.resolve(import.meta.dirname, "../dist/public/assets");

if (!fs.existsSync(assetsDir)) {
  console.error(`[check-bundle-size] Assets dir not found: ${assetsDir}`);
  process.exit(1);
}

const files = fs.readdirSync(assetsDir);
const indexFile = files.find((f) => f.startsWith("index-") && f.endsWith(".js"));

if (!indexFile) {
  console.error(`[check-bundle-size] Main index chunk not found in ${assetsDir}`);
  process.exit(1);
}

const indexPath = path.join(assetsDir, indexFile);
const indexStats = fs.statSync(indexPath);
const indexSizeKb = Math.round(indexStats.size / 1024);

console.log(`[check-bundle-size] Main bundle (${indexFile}): ${indexSizeKb} KB (Limit: 260 KB)`);

if (indexSizeKb > 260) {
  console.error(`[check-bundle-size] FAIL: Main bundle size ${indexSizeKb} KB exceeds 260 KB limit!`);
  process.exit(1);
}

const localeChunks = files.filter((f) => f.startsWith("locale-") && f.endsWith(".js"));
console.log(`[check-bundle-size] Found ${localeChunks.length} locale chunks:`, localeChunks.join(", "));

console.log(`[check-bundle-size] PASS: Bundle sizes and split chunks verified!`);
process.exit(0);
