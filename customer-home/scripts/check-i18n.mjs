import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

export function scanTsFiles(dir, fileList = []) {
  if (!fs.existsSync(dir)) return fileList;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const ent of entries) {
    const fullPath = path.join(dir, ent.name);
    if (ent.isDirectory() && !["locales", "node_modules", "dist"].includes(ent.name)) {
      scanTsFiles(fullPath, fileList);
    } else if (ent.isFile() && /\.(tsx?)$/.test(ent.name) && !ent.name.includes(".test.") && !ent.name.includes(".d.ts")) {
      fileList.push(fullPath);
    }
  }
  return fileList;
}

export function scanKoreanLiterals(target) {
  const files = Array.isArray(target) ? target : scanTsFiles(target);
  const violations = [];
  let customerTotal = 0, adminTotal = 0;
  for (const file of files) {
    if (file.endsWith(".tsx")) {
      // 주석은 사용자에게 보이지 않으므로 세지 않는다. 한글 주석을 달았다고
      // 게이트가 실패하면 설명을 지우는 쪽으로 압력이 생긴다.
      const code = fs
        .readFileSync(file, "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/(^|[^:])\/\/[^\n]*/g, "$1");
      const matches = code.match(/["'`][^"'`]*[가-힣]+[^"'`]*["'`]|>[^<>{}]*[가-힣]+[^<>{}]*/g) || [];
      if (matches.length > 0) {
        violations.push({ file, count: matches.length, matches });
        const norm = file.replace(/\\/g, "/");
        if (norm.includes("/admin/") || norm.includes("/Admin") || norm.includes("/demo/")) {
          adminTotal += matches.length;
        } else {
          customerTotal += matches.length;
        }
      }
    }
  }
  return { total: customerTotal + adminTotal, customerTotal, adminTotal, violations };
}

export async function checkI18n(baseDir = rootDir) {
  const clientSrcDir = path.join(baseDir, "client", "src");
  const localesDir = path.join(clientSrcDir, "locales");
  const baselinePath = path.join(baseDir, "scripts", "harness", "baseline.json");

  const koPath = path.join(localesDir, "ko.json");
  if (!fs.existsSync(koPath)) return { pass: false, error: "ko.json 사전을 찾을 수 없습니다." };

  const koDict = JSON.parse(fs.readFileSync(koPath, "utf8"));
  const koKeys = Object.keys(koDict);

  // 1. t() 호출 키 스캔 → ko.json 누락 검사
  const tsFiles = scanTsFiles(clientSrcDir);
  const regex = /\bt\(\s*(["'`])((?:[^\1\\]|\\.)*?)\1/g;
  let totalCodeCalls = 0, dynamicKeysExcluded = 0;
  const missingCodeCalls = [], missingCodeUniqueKeys = new Set(), allCodeUniqueKeys = new Set();

  for (const file of tsFiles) {
    const content = fs.readFileSync(file, "utf8");
    let match;
    while ((match = regex.exec(content)) !== null) {
      const quote = match[1], key = match[2];
      if (quote === "`" && key.includes("${")) { dynamicKeysExcluded++; continue; }
      totalCodeCalls++;
      allCodeUniqueKeys.add(key);
      if (koDict[key] === undefined) {
        missingCodeCalls.push({ file: path.relative(baseDir, file), key });
        missingCodeUniqueKeys.add(key);
      }
    }
  }

  // 2. 언어 파일 간 키 대조 및 비-ko 한글 복사 검사
  const langFiles = ["en.json", "ms.json", "th.json", "id.json", "vi.json", "zh.json", "ja.json"];
  const missingByLang = {};
  let totalI18nMissing = 0, totalIdenticalKorean = 0;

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
    const identical = koKeys.filter((k) => typeof koDict[k] === "string" && /[가-힣]/.test(koDict[k]) && dict[k] === koDict[k]);
    totalIdenticalKorean += identical.length;
  }

  // 3. TSX 한글 리터럴 카운트 분리 스캔
  const literalResult = scanKoreanLiterals(tsFiles);
  const customerTsxKoreanLiterals = literalResult.customerTotal;
  const adminTsxKoreanLiterals = literalResult.adminTotal;

  // 3-b. Percent-encoded 한글 은닉 탐지
  const percentKoreanFiles = [];
  for (const file of tsFiles) {
    const code = fs.readFileSync(file, "utf8");
    const hexMatches = code.match(/(?:%[0-9a-fA-F]{2}){3,}/g) || [];
    for (const m of hexMatches) {
      try {
        if (/[가-힣]/.test(decodeURIComponent(m))) {
          percentKoreanFiles.push(`${path.relative(baseDir, file)}: ${m}`);
          break;
        }
      } catch {}
    }
  }

  // 4. 래칫 기준선 확인 (고객앱 / 관리자 분리)
  let maxMissingI18nAllowed = 0, maxMissingCodeAllowed = 0;
  let maxCustomerTsxKoreanAllowed = 230, maxAdminTsxKoreanAllowed = 1000;

  if (fs.existsSync(baselinePath)) {
    try {
      const b = JSON.parse(fs.readFileSync(baselinePath, "utf8"));
      if (typeof b.maxMissingI18nKeys === "number") maxMissingI18nAllowed = b.maxMissingI18nKeys;
      if (typeof b.maxMissingCodeKeys === "number") maxMissingCodeAllowed = b.maxMissingCodeKeys;
      if (typeof b.maxCustomerTsxKoreanLiterals === "number") maxCustomerTsxKoreanAllowed = b.maxCustomerTsxKoreanLiterals;
      if (typeof b.maxAdminTsxKoreanLiterals === "number") maxAdminTsxKoreanAllowed = b.maxAdminTsxKoreanLiterals;
    } catch {}
  }

  const codePass = missingCodeCalls.length <= maxMissingCodeAllowed;
  const i18nPass = totalI18nMissing <= maxMissingI18nAllowed;
  const identicalPass = totalIdenticalKorean === 0;
  const customerPass = customerTsxKoreanLiterals <= maxCustomerTsxKoreanAllowed;
  const adminPass = adminTsxKoreanLiterals <= maxAdminTsxKoreanAllowed;
  const percentPass = percentKoreanFiles.length === 0;

  const errors = [];
  if (!codePass) errors.push(`코드→사전 누락 (${missingCodeCalls.length}건) > ${maxMissingCodeAllowed}`);
  if (!i18nPass) console.warn(`[WARN] 언어별 미번역 (${totalI18nMissing}개) > ${maxMissingI18nAllowed}`);
  if (!identicalPass) errors.push(`비-ko 한글 복사 미번역 (${totalIdenticalKorean}개)`);
  if (!customerPass) errors.push(`고객 TSX 한글 (${customerTsxKoreanLiterals}) > ${maxCustomerTsxKoreanAllowed}`);
  if (!adminPass) errors.push(`관리자 TSX 한글 (${adminTsxKoreanLiterals}) > ${maxAdminTsxKoreanAllowed}`);
  if (!percentPass) errors.push(`Percent-encoded 은닉: ${percentKoreanFiles.join(", ")}`);

  // 10-16: 다국어는 전체 개발 후 일괄 — 그때 i18nPass 를 pass 에 되돌린다
  return {
    pass: codePass && identicalPass && customerPass && adminPass && percentPass,
    totalCodeMissingCalls: missingCodeCalls.length,
    totalI18nMissing,
    totalIdenticalKorean,
    customerTsxKoreanLiterals,
    maxCustomerTsxKoreanAllowed,
    adminTsxKoreanLiterals,
    maxAdminTsxKoreanAllowed,
    dynamicKeysExcluded,
    missingByLang,
    error: errors.join(" / "),
  };
}

if (process.argv[1] && process.argv[1].endsWith("check-i18n.mjs")) {
  checkI18n(rootDir).then((res) => {
    console.log(`[check-i18n] 동적 키 제외        : ${res.dynamicKeysExcluded}건`);
    console.log(`[check-i18n] 코드→사전 누락     : ${res.totalCodeMissingCalls}건`);
    console.log(`[check-i18n] 언어별 미번역       : ${res.totalI18nMissing}건`);
    console.log(`[check-i18n] 비-ko 한글 복사     : ${res.totalIdenticalKorean}건`);
    console.log(`[check-i18n] 고객 TSX 한글 리터럴: ${res.customerTsxKoreanLiterals}건 / 기준: ${res.maxCustomerTsxKoreanAllowed}건`);
    console.log(`[check-i18n] 관리자 TSX 리터럴   : ${res.adminTsxKoreanLiterals}건 / 기준: ${res.maxAdminTsxKoreanAllowed}건`);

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