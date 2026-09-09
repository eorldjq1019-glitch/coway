#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MAX_SIZE_BYTES = 200 * 1024; // 200KB
// 히어로 지갑 원본(1280w)은 DPR3 폰·레티나 데스크톱에만 서빙된다.
// 폰 다운로드는 720w/960w 가 받아내므로 이 한 파일만 예외로 둔다.
// 예외는 무제한이 아니라 별도 상한(400KB)을 지킨다.
const EXCEPTIONS = new Map([["brand/wallet-front.webp", 400 * 1024]]);
const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".avif", ".ico"]);

const publicDir = path.resolve(__dirname, "../client/public");

function scanDir(dir, violations = []) {
  if (!fs.existsSync(dir)) return violations;
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      scanDir(fullPath, violations);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (IMAGE_EXTENSIONS.has(ext)) {
        const stat = fs.statSync(fullPath);
        const relPath = path.relative(publicDir, fullPath).split(path.sep).join("/");
        const sizeKb = (stat.size / 1024).toFixed(1);
        const limitBytes = EXCEPTIONS.get(relPath) ?? MAX_SIZE_BYTES;
        const limitKb = (limitBytes / 1024).toFixed(0);

        if (stat.size > limitBytes) {
          violations.push({
            path: relPath,
            sizeKb,
            limitKb,
          });
        } else if (EXCEPTIONS.has(relPath)) {
          console.warn(`⚠️  예외 허용: ${relPath} (${sizeKb} KB, 상한 400KB)`);
        }
      }
    }
  }
  return violations;
}

const violations = scanDir(publicDir);

if (violations.length > 0) {
  console.error("❌ [check-assets] Found images exceeding limit:");
  for (const v of violations) {
    console.error(`   - ${v.path} (${v.sizeKb} KB > ${v.limitKb} KB)`);
  }
  process.exit(1);
} else {
  console.log("✅ [check-assets] All public images are within the 200KB limit.");
  process.exit(0);
}
