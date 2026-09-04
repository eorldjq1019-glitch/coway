import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CSP_HEADER_VALUE } from "../shared/csp.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, "../dist");
const VERCEL_JSON = path.resolve(__dirname, "../vercel.json");

console.log("🛡️  [check-csp] CSP 정적 무결성 스캔 시작...");

const vercelConfig = JSON.parse(fs.readFileSync(VERCEL_JSON, "utf8"));
const cspHeader = vercelConfig.headers?.[0]?.headers?.find(
  (h) => h.key === "Content-Security-Policy-Report-Only" || h.key === "Content-Security-Policy"
);

if (!cspHeader) {
  console.error("❌ [check-csp] vercel.json에 CSP 헤더가 정의되지 않았습니다.");
  process.exit(1);
}

const policy = cspHeader.value;

// 1. shared/csp.ts 상수와의 동일성 검증
if (policy !== CSP_HEADER_VALUE) {
  console.error("❌ [check-csp] vercel.json CSP 헤더가 shared/csp.ts 정의와 일치하지 않습니다 (정책 드리프트).");
  console.error("  vercel.json :", policy);
  console.error("  shared/csp  :", CSP_HEADER_VALUE);
  process.exit(1);
}

// 2. script-src 내 'unsafe-inline' 완전 제거 검증
if (/script-src[^;]*'unsafe-inline'/.test(policy)) {
  console.error("❌ [check-csp] CSP script-src에 'unsafe-inline'이 포함되어 있습니다 (보안 위반).");
  process.exit(1);
}

// 3. 'unsafe-eval' 금지 검증
if (policy.includes("'unsafe-eval'")) {
  console.error("❌ [check-csp] CSP 정책에 'unsafe-eval'이 포함되어 있습니다 (보안 위반).");
  process.exit(1);
}

// 4. 클릭재킹 방어 검증
if (!policy.includes("frame-ancestors 'none'")) {
  console.error("❌ [check-csp] CSP 정책에 frame-ancestors 'none'이 누락되었습니다 (클릭재킹 방어).");
  process.exit(1);
}

// 5. CSP 위반 보고서 수집 엔드포인트 검증
if (!policy.includes("report-uri /api/csp-report")) {
  console.error("❌ [check-csp] CSP 정책에 report-uri /api/csp-report 가 누락되었습니다.");
  process.exit(1);
}

// 6. dist 빌드 결과물 내 인라인 스크립트 정적 스캔 (존재할 경우에만 수행)
if (fs.existsSync(DIST_DIR)) {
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
      const scriptTags = content.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi);
      for (const match of scriptTags) {
        const attrs = match[1];
        const body = match[2].trim();
        if (!attrs.includes("src=") && body.length > 0) {
          if (!attrs.includes('type="application/ld+json"') && !attrs.includes('type="module"')) {
            inlineScriptViolations++;
            console.warn(`⚠️  [check-csp] 인라인 스크립트 감지: ${path.relative(DIST_DIR, file)}`);
          }
        }
      }
    }
  }

  if (inlineScriptViolations > 0) {
    console.warn(`⚠️  [check-csp] 인라인 스크립트 ${inlineScriptViolations}건 감지됨 (Report-Only 수집 중, 차후 nonce/외부화 대상)`);
  }
}

console.log("✅ [check-csp] vercel.json ↔ shared/csp.ts 정책 일치 확인");
console.log("✅ [check-csp] script-src 'unsafe-inline' 완전 제거 및 /api/csp-report 구성 검증 완료");
process.exit(0);
