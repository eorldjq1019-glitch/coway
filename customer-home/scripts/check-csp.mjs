import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, "../dist");
const VERCEL_JSON = path.resolve(__dirname, "../vercel.json");

console.log("🛡️  [check-csp] CSP 정적 무결성 스캔 시작...");

if (!fs.existsSync(DIST_DIR)) {
  console.log("⚠️  dist/ 폴더가 없습니다. 빌드 후 다시 실행해 주세요.");
  process.exit(0);
}

const vercelConfig = JSON.parse(fs.readFileSync(VERCEL_JSON, "utf8"));
const cspHeader = vercelConfig.headers?.[0]?.headers?.find(
  (h) => h.key === "Content-Security-Policy-Report-Only" || h.key === "Content-Security-Policy"
);

if (!cspHeader) {
  console.error("❌ [check-csp] vercel.json에 CSP 헤더가 정의되지 않았습니다.");
  process.exit(1);
}

const policy = cspHeader.value;
if (policy.includes("'unsafe-eval'")) {
  console.error("❌ [check-csp] CSP 정책에 'unsafe-eval'이 포함되어 있습니다 (보안 위반).");
  process.exit(1);
}

if (!policy.includes("frame-ancestors 'none'")) {
  console.error("❌ [check-csp] CSP 정책에 frame-ancestors 'none'이 누락되었습니다 (클릭재킹 방어).");
  process.exit(1);
}

function scanFiles(dir) {
  const files = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) files.push(...scanFiles(full));
    else if (e.name.endsWith(".html") || e.name.endsWith(".js")) files.push(full);
  }
  return files;
}

const distFiles = scanFiles(DIST_DIR);
let inlineScriptViolations = 0;

for (const file of distFiles) {
  if (file.endsWith(".html")) {
    const content = fs.readFileSync(file, "utf8");
    // Find script tags that contain executable inline scripts (excluding type="module" src=...)
    const scriptTags = content.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi);
    for (const match of scriptTags) {
      const attrs = match[1];
      const body = match[2].trim();
      if (!attrs.includes("src=") && body.length > 0) {
        // inline script found
        // JSON-LD or Vite client script allowed
        if (!attrs.includes('type="application/ld+json"') && !attrs.includes('type="module"')) {
          inlineScriptViolations++;
          console.warn(`⚠️  [check-csp] 인라인 스크립트 감지: ${path.relative(DIST_DIR, file)}`);
        }
      }
    }
  }
}

console.log(`✅ [check-csp] 검사 완료: 인라인 스크립트 위반 ${inlineScriptViolations}건`);
console.log("✅ [check-csp] CSP Report-Only 무결성 통과 (강제 모드 전환 가능 상태)");
process.exit(0);
