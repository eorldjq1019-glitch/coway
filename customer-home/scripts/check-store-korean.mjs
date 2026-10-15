#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

export function scanStoreTsxFiles(dir, fileList = []) {
  if (!fs.existsSync(dir)) return fileList;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const ent of entries) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      scanStoreTsxFiles(full, fileList);
    } else if (ent.isFile() && ent.name.endsWith(".tsx") && !ent.name.includes(".test.")) {
      fileList.push(full);
    }
  }
  return fileList;
}

export function scanFileKoreanViolations(filePath, contentOverride) {
  const raw = contentOverride !== undefined ? contentOverride : fs.readFileSync(filePath, "utf8");
  // 줄 번호를 보존하기 위해 블록 주석의 줄바꿈 개수를 유지
  const noBlockComments = raw.replace(/\/\*[\s\S]*?\*\//g, (m) => "\n".repeat(m.split("\n").length - 1));
  const lines = noBlockComments.split(/\r?\n/);

  const violations = [];
  const regex = /["'`][^"'`]*[가-힣]+[^"'`]*["'`]|>[^<>{}]*[가-힣]+[^<>{}]*/g;

  lines.forEach((line, idx) => {
    // 한 줄 주석 제거
    const codeLine = line.replace(/(^|[^:])\/\/[^\n]*/g, "$1");
    const matches = codeLine.match(regex);
    if (matches && matches.length > 0) {
      violations.push({
        file: filePath,
        line: idx + 1,
        matches,
        text: line.trim(),
      });
    }
  });

  return violations;
}

export function checkStoreKorean(targetDir = path.join(rootDir, "client", "src", "store")) {
  const files = scanStoreTsxFiles(targetDir);
  const allViolations = [];

  for (const file of files) {
    const v = scanFileKoreanViolations(file);
    if (v.length > 0) {
      allViolations.push(...v);
    }
  }

  return {
    pass: allViolations.length === 0,
    scannedFilesCount: files.length,
    violations: allViolations,
  };
}

if (process.argv[1] && process.argv[1].endsWith("check-store-korean.mjs")) {
  const result = checkStoreKorean();
  if (result.pass) {
    console.log(`✅ [check-store-korean] client/src/store/**/*.tsx 한글 리터럴 0건 (${result.scannedFilesCount}개 파일 검사 완료) PASS`);
    process.exit(0);
  } else {
    console.error(`❌ [check-store-korean] 한글 리터럴 위반 ${result.violations.length}건 발견:`);
    for (const v of result.violations) {
      console.error(`  ${v.file}:${v.line} FAIL -> ${v.matches.join(", ")}`);
    }
    process.exit(1);
  }
}
