import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function checkSecretScan(baseDir) {
  const dirs = ["server", "client", "shared", "scripts"];
  // 시크릿 폴백 리터럴 (빈 문자열 기본값 || "" 은 제외하고 실제 비어있지 않은 리터럴 감지)
  const patFallback = new RegExp("process\\.env\\.[A-Z_]*(SECRET|KEY|TOKEN|PASSWORD)[A-Z_]*\\s*\\|\\|\\s*['\"]([^'\"]+)['\"]", "i");
  // 실제 하드코딩된 시크릿 패턴 (30자 이상 Google API Key, Stripe Live Key, PEM Private Key 블록, 40자 이상 JWT)
  const patSecret = new RegExp("(?:AIza[0-9A-Za-z_-]{30,}|sk_live_[0-9a-zA-Z]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|eyJ[A-Za-z0-9_-]{40,})");

  const violations = [];

  function scanDirectory(dir) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const ent of entries) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        if (!["node_modules", "dist", ".git", "coverage", ".next"].includes(ent.name)) {
          scanDirectory(full);
        }
      } else if (ent.isFile()) {
        const ext = path.extname(ent.name);
        if (![".ts", ".tsx", ".js", ".mjs", ".cjs"].includes(ext)) continue;
        if (ent.name.includes(".test.") || ent.name.includes(".spec.") || ent.name.startsWith("test")) continue;
        if (ent.name === "secret-scan.mjs") continue;

        const content = fs.readFileSync(full, "utf8");
        const lines = content.split("\n");
        lines.forEach((line, idx) => {
          const fallbackMatch = line.match(patFallback);
          if (fallbackMatch && fallbackMatch[2].trim().length > 0) {
            violations.push({
              file: path.relative(baseDir, full),
              line: idx + 1,
              type: "secret_fallback_literal",
              snippet: line.trim(),
            });
          }
          if (patSecret.test(line)) {
            violations.push({
              file: path.relative(baseDir, full),
              line: idx + 1,
              type: "hardcoded_secret_token",
              snippet: line.trim().slice(0, 100),
            });
          }
        });
      }
    }
  }

  for (const d of dirs) {
    scanDirectory(path.join(baseDir, d));
  }

  if (violations.length > 0) {
    const details = violations.map((v) => `${v.file}:${v.line} (${v.type}) -> ${v.snippet}`).join("\n");
    return {
      name: "시크릿 무결성 및 폴백 방지 검사",
      pass: false,
      error: `시크릿 노출 또는 폴백 리터럴 발견 (${violations.length}건):\n${details}`,
      violations,
    };
  }

  return {
    name: "시크릿 무결성 및 폴백 방지 검사",
    pass: true,
  };
}

// CLI 실행 지원
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  const projectRoot = path.resolve(__dirname, "..", "..");
  checkSecretScan(projectRoot).then((res) => {
    if (res.pass) {
      console.log("✅ [PASS] 시크릿 무결성 및 폴백 방지 검증 완료 (0건 위반)");
      process.exit(0);
    } else {
      console.error(`❌ [FAIL] ${res.error}`);
      process.exit(1);
    }
  }).catch((err) => {
    console.error("검사 스크립트 실행 오류:", err);
    process.exit(1);
  });
}
