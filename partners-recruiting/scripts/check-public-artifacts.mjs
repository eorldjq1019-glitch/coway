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
];

const requiredPaths = [
  { p: path.join(serverDistDir, "index.js"), desc: "server-dist/index.js" },
  { p: path.join(distDir, "index.html"), desc: "dist/index.html" },
  { p: path.join(distDir, "robots.txt"), desc: "dist/robots.txt" },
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

if (errors.length > 0) {
  console.error("check-public-artifacts: FAILED");
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log("check-public-artifacts: OK");
process.exit(0);
