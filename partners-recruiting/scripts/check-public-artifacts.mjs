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
  { p: path.join(distDir, "strength", "index.html"), desc: "dist/strength/index.html" },
  { p: path.join(distDir, "tools", "index.html"), desc: "dist/tools/index.html" },
  { p: path.join(distDir, "customer", "index.html"), desc: "dist/customer/index.html" },
  { p: path.join(distDir, "survey", "index.html"), desc: "dist/survey/index.html" },
  { p: path.join(distDir, "apply", "index.html"), desc: "dist/apply/index.html" },
  { p: path.join(distDir, "apply", "complete", "index.html"), desc: "dist/apply/complete/index.html" },
  { p: path.join(distDir, "privacy", "index.html"), desc: "dist/privacy/index.html" },
  { p: path.join(distDir, "terms", "index.html"), desc: "dist/terms/index.html" },
  { p: path.join(distDir, "404", "index.html"), desc: "dist/404/index.html" },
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

// 개발 도구 jsxLocPlugin 이 운영 번들에 섞이면 data-loc="소스경로:줄:칸" 속성이 방문자에게 노출된다(PH12).
for (const sub of ["assets", path.join("public", "assets")]) {
  const dir = path.join(distDir, sub);
  if (!fs.existsSync(dir)) continue;
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith(".js")) continue;
    if (fs.readFileSync(path.join(dir, name), "utf8").includes("data-loc")) {
      errors.push(`[FORBIDDEN] ${path.join("dist", sub, name)} 에 data-loc 소스 위치 속성이 들어 있음(jsxLocPlugin 이 운영 빌드에 포함됨)`);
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
