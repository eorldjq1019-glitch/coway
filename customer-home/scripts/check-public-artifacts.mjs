import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");
const serverDistDir = path.join(rootDir, "server-dist");

const forbiddenPaths = [
  { p: path.join(distDir, "index.js"), desc: "dist/index.js" },
  { p: path.join(distDir, "server"), desc: "dist/server" },
  { p: path.join(distDir, "__manus__"), desc: "dist/__manus__" },
  { p: path.join(distDir, "public", "__manus__"), desc: "dist/public/__manus__" },
  { p: path.join(distDir, "public", "index.js"), desc: "dist/public/index.js" },
  { p: path.join(distDir, "public", "server"), desc: "dist/public/server" },
  { p: path.join(distDir, "prd-3d-showroom-x7k9m2v4.html"), desc: "dist/prd-3d-showroom-x7k9m2v4.html" },
  { p: path.join(distDir, "admin.html"), desc: "dist/admin.html" },
  { p: path.join(distDir, "public", "admin.html"), desc: "dist/public/admin.html" },
];

const requiredPaths = [
  { p: path.join(serverDistDir, "server", "index.js"), desc: "server-dist/server/index.js" },
  { p: path.join(distDir, "index.html"), desc: "dist/index.html" },
  { p: path.join(distDir, "robots.txt"), desc: "dist/robots.txt" },
  { p: path.join(distDir, "manifest.webmanifest"), desc: "dist/manifest.webmanifest" },
  { p: path.join(distDir, "favicon.svg"), desc: "dist/favicon.svg" },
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

for (const item of forbiddenPaths) {
  if (fs.existsSync(item.p)) {
    errors.push(`[FORBIDDEN] ${item.desc} exists`);
  }
}

for (const item of requiredPaths) {
  if (!fs.existsSync(item.p)) {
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
