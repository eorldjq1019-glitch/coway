import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultBaseDir = path.resolve(__dirname, "..");

const FORBIDDEN_REGEX = /(파트너스|공식[\s　]*파트너|공식[\s　]*대리점)/g;

function findFiles(dir, filterFn, out = []) {
  if (!fs.existsSync(dir)) return out;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const ent of entries) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      findFiles(full, filterFn, out);
    } else if (ent.isFile() && filterFn(ent.name, full)) {
      out.push(full);
    }
  }
  return out;
}

export function checkStoreForbiddenWords(baseDir = defaultBaseDir) {
  const errors = [];
  const filesToCheck = [];

  const storeDir = path.join(baseDir, "client/src/store");
  findFiles(storeDir, (name) => {
    return /\.(tsx?|css)$/.test(name) && !name.includes(".test.") && !name.includes(".spec.");
  }, filesToCheck);

  const llmsFile = path.join(baseDir, "client/public/llms.txt");
  if (fs.existsSync(llmsFile)) {
    filesToCheck.push(llmsFile);
  }

  const seoDir = path.join(baseDir, "server/seo");
  if (fs.existsSync(seoDir)) {
    const entries = fs.readdirSync(seoDir, { withFileTypes: true });
    for (const ent of entries) {
      if (ent.isFile() && ent.name.endsWith(".ts") && !ent.name.includes(".test.") && !ent.name.includes(".spec.")) {
        filesToCheck.push(path.join(seoDir, ent.name));
      }
    }
  }

  const distDir = path.join(baseDir, "dist");
  if (fs.existsSync(distDir)) {
    findFiles(distDir, (name, full) => {
      if (name !== "index.html") return false;
      const rel = path.relative(distDir, full).replace(/\\/g, "/");
      if (rel.includes("admin") || rel.includes("ops-")) return false;
      return true;
    }, filesToCheck);
  }

  for (const filePath of filesToCheck) {
    const content = fs.readFileSync(filePath, "utf-8");
    const lines = content.split("\n");
    const rel = path.relative(baseDir, filePath).replace(/\\/g, "/");
    lines.forEach((line, idx) => {
      let match;
      FORBIDDEN_REGEX.lastIndex = 0;
      while ((match = FORBIDDEN_REGEX.exec(line)) !== null) {
        errors.push(`${rel}:${idx + 1}: ${match[1]}`);
      }
    });
  }

  return {
    pass: errors.length === 0,
    errors,
    checkedCount: filesToCheck.length,
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const result = checkStoreForbiddenWords();
  if (result.pass) {
    console.log(`✅ [check-store-forbidden-words] PASS (${result.checkedCount}개 파일 검사 완료, 금지어 0건)`);
    process.exit(0);
  } else {
    console.error(`❌ [check-store-forbidden-words] FAIL: 금지어 ${result.errors.length}건 발견:`);
    for (const err of result.errors) console.error(`  - ${err}`);
    process.exit(1);
  }
}
