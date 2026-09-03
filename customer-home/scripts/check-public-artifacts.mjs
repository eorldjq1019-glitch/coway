import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");

const forbiddenArtifacts = [
  { rel: "index.js", desc: "Server bundle in public dist root (dist/index.js)" },
  { rel: "__manus__", desc: "Manus internal directory (dist/__manus__)" },
  { rel: "prd-3d-showroom-x7k9m2v4.html", desc: "PRD showroom html (dist/prd-3d-showroom-x7k9m2v4.html)" },
];

const requiredArtifacts = [
  { rel: path.join("server", "index.js"), desc: "Server bundle (dist/server/index.js)" },
  { rel: "index.html", desc: "Client HTML entry (dist/index.html)" },
  { rel: "robots.txt", desc: "robots.txt (dist/robots.txt)" },
  { rel: "manifest.webmanifest", desc: "manifest.webmanifest (dist/manifest.webmanifest)" },
  { rel: "favicon.svg", desc: "favicon.svg (dist/favicon.svg)" },
];

const forbiddenContentChecks = [
  { rel: "index.html", pattern: "coway.co.kr", desc: "coway.co.kr in dist/index.html" },
  { rel: path.join("en", "index.html"), pattern: "coway.co.kr", desc: "coway.co.kr in dist/en/index.html" },
];

const errors = [];

if (!fs.existsSync(distDir)) {
  console.error("check-public-artifacts: FAILED - dist directory does not exist. Run npm run build first.");
  process.exit(1);
}

for (const item of forbiddenArtifacts) {
  const fullPath = path.join(distDir, item.rel);
  if (fs.existsSync(fullPath)) {
    errors.push(`[FORBIDDEN] ${item.desc} exists`);
  }
}

for (const item of requiredArtifacts) {
  const fullPath = path.join(distDir, item.rel);
  if (!fs.existsSync(fullPath)) {
    errors.push(`[MISSING] ${item.desc} does not exist`);
  }
}

for (const item of forbiddenContentChecks) {
  const fullPath = path.join(distDir, item.rel);
  if (fs.existsSync(fullPath)) {
    const content = fs.readFileSync(fullPath, "utf8");
    if (content.includes(item.pattern)) {
      errors.push(`[FORBIDDEN CONTENT] ${item.desc}`);
    }
  } else {
    errors.push(`[MISSING] ${item.rel} does not exist for content check`);
  }
}

// WebP artifacts check (G8b)
const publicAssetsDir = path.join(rootDir, "client", "public", "assets");
if (fs.existsSync(publicAssetsDir)) {
  const jpgScenes = fs.readdirSync(publicAssetsDir).filter((f) => f.startsWith("scene_") && f.endsWith(".jpg"));
  for (const jpg of jpgScenes) {
    const webpName = jpg.replace(/\.jpg$/, ".webp");
    const webpPublicPath = path.join(publicAssetsDir, webpName);
    if (!fs.existsSync(webpPublicPath)) {
      errors.push(`[MISSING WEBP] ${webpName} does not exist in client/public/assets`);
    }
  }
}

if (errors.length > 0) {
  console.error("check-public-artifacts: FAILED");
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log("check-public-artifacts: OK");
process.exit(0);
