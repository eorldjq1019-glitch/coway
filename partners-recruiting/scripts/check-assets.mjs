#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MAX_SIZE_BYTES = 200 * 1024; // 200KB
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
        if (stat.size > MAX_SIZE_BYTES) {
          const relPath = path.relative(publicDir, fullPath);
          violations.push({
            path: relPath,
            sizeKb: (stat.size / 1024).toFixed(1),
          });
        }
      }
    }
  }
  return violations;
}

const violations = scanDir(publicDir);

if (violations.length > 0) {
  console.error("❌ [check-assets] Found images exceeding 200KB limit:");
  for (const v of violations) {
    console.error(`   - ${v.path} (${v.sizeKb} KB > 200 KB)`);
  }
  process.exit(1);
} else {
  console.log("✅ [check-assets] All public images are within the 200KB limit.");
  process.exit(0);
}
