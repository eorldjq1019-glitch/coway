import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

function scanTsFiles(dir, fileList = []) {
  if (!fs.existsSync(dir)) return fileList;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const ent of entries) {
    const fullPath = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (ent.name !== "locales" && ent.name !== "node_modules" && ent.name !== "dist") {
        scanTsFiles(fullPath, fileList);
      }
    } else if (ent.isFile() && /\.(tsx?)$/.test(ent.name) && !ent.name.includes(".test.") && !ent.name.includes(".d.ts")) {
      fileList.push(fullPath);
    }
  }
  return fileList;
}

export async function checkI18n(baseDir = rootDir) {
  const clientSrcDir = path.join(baseDir, "client", "src");
  const localesDir = path.join(clientSrcDir, "locales");
  const baselinePath = path.join(baseDir, "scripts", "harness", "baseline.json");

  const koPath = path.join(localesDir, "ko.json");
  if (!fs.existsSync(koPath)) {
    return { pass: false, error: "ko.json 사전을 찾을 수 없습니다." };
  }

  const koDict = JSON.parse(fs.readFileSync(koPath, "utf8"));
  const koKeys = Object.keys(koDict);

  // 1. 소스 코드(client/src) 전체 t() 호출 키 스캔 → ko.json 누락 검사
  const tsFiles = scanTsFiles(clientSrcDir);
  const regex = /\bt\(\s*(["'`])((?:[^\1\\]|\\.)*?)\1/g;

  let totalCodeCalls = 0;
  let dynamicKeysExcluded = 0;
  const missingCodeCalls = [];
  const missingCodeUniqueKeys = new Set();
  const allCodeUniqueKeys = new Set();

  for (const file of tsFiles) {
    const content = fs.readFileSync(file, "utf8");
    let match;
    while ((match = regex.exec(content)) !== null) {
      const quote = match[1];
      const key = match[2];
      if (quote === "`" && key.includes("${")) {
        dynamicKeysExcluded++;
        continue;
      }
      totalCodeCalls++;
      allCodeUniqueKeys.add(key);
      if (koDict[key] === undefined) {
        missingCodeCalls.push({ file: path.relative(baseDir, file), key });
        missingCodeUniqueKeys.add(key);
      }
    }
  }

  // 2. 언어 파일 간 키 대조 (기존)
  const langFiles = ["en.json", "ms.json", "th.json", "id.json", "vi.json", "zh.json", "ja.json"];
  const missingByLang = {};
  let totalI18nMissing = 0;

  for (const file of langFiles) {
    const filePath = path.join(localesDir, file);
    const langCode = path.basename(file, ".json");

    if (!fs.existsSync(filePath)) {
      missingByLang[langCode] = koKeys.length;
      totalI18nMissing += koKeys.length;
      continue;
    }

    const dict = JSON.parse(fs.readFileSync(filePath, "utf8"));
    const missing = koKeys.filter((k) => dict[k] === undefined || dict[k] === "");
    if (missing.length > 0) {
      missingByLang[langCode] = missing.length;
      totalI18nMissing += missing.length;
    }
  }

  // 3. 래칫 기준선 확인
  let maxMissingI18nAllowed = 0;
  let maxMissingCodeAllowed = 0;

  if (fs.existsSync(baselinePath)) {
    try {
      const baseline = JSON.parse(fs.readFileSync(baselinePath, "utf8"));
      if (typeof baseline.maxMissingI18nKeys === "number") {
        maxMissingI18nAllowed = baseline.maxMissingI18nKeys;
      }
      if (typeof baseline.maxMissingCodeKeys === "number") {
        maxMissingCodeAllowed = baseline.maxMissingCodeKeys;
      }
    } catch {
      // ignore
    }
  }

  const codePass = missingCodeCalls.length <= maxMissingCodeAllowed;
  const i18nPass = totalI18nMissing <= maxMissingI18nAllowed;

  const errors = [];
  if (!codePass) {
    errors.push(
      `코드→사전 누락 (${missingCodeCalls.length}건, 고유 키 ${missingCodeUniqueKeys.size}개)이 래칫 기준선 (${maxMissingCodeAllowed}건)을 초과했습니다.`
    );
  }
  if (!i18nPass) {
    errors.push(
      `언어별 미번역 키 누락 (${totalI18nMissing}개)이 래칫 기준선 (${maxMissingI18nAllowed}개)을 초과했습니다: ` +
        Object.entries(missingByLang).map(([l, c]) => `${l}:${c}개`).join(", ")
    );
  }

  return {
    pass: codePass && i18nPass,
    totalCodeMissingCalls: missingCodeCalls.length,
    uniqueCodeMissingKeys: missingCodeUniqueKeys.size,
    dynamicKeysExcluded,
    maxMissingCodeAllowed,
    totalI18nMissing,
    maxMissingI18nAllowed,
    missingByLang,
    error: errors.join(" / "),
  };
}

// 직접 스크립트로 실행될 때
if (process.argv[1] && process.argv[1].endsWith("check-i18n.mjs")) {
  checkI18n(rootDir).then((res) => {
    console.log(`[check-i18n] 동적 키 제외        : ${res.dynamicKeysExcluded}건 (\${} 포함 템플릿 리터럴)`);
    console.log(`[check-i18n] 코드→사전 누락     : ${res.totalCodeMissingCalls}건 (고유 키 ${res.uniqueCodeMissingKeys}개) / 허용: ${res.maxMissingCodeAllowed}건`);
    console.log(`[check-i18n] 언어별 미번역       : ${res.totalI18nMissing}건 / 허용: ${res.maxMissingI18nAllowed}건`);

    if (res.pass) {
      console.log(`✅ [check-i18n] 모든 다국어 검사 통과`);
      process.exit(0);
    } else {
      console.error(`❌ [check-i18n] ${res.error}`);
      process.exit(1);
    }
  }).catch((err) => {
    console.error("❌ [check-i18n] 오류:", err);
    process.exit(1);
  });
}
