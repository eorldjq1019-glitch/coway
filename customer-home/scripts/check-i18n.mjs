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

  // 2. 언어 파일 간 키 대조 및 비-ko 한글 복사 미번역 검사
  const langFiles = ["en.json", "ms.json", "th.json", "id.json", "vi.json", "zh.json", "ja.json"];
  const missingByLang = {};
  let totalI18nMissing = 0;
  let totalIdenticalKorean = 0;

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

  // 3. 고객 TSX 한글 리터럴 카운트 스캔
  const isCustomerSurface = (f) => {
    const norm = f.replace(/\\/g, "/");
    return norm.includes("/components/home/") || norm.includes("/components/portal/") ||
      norm.includes("/components/partner/") || norm.includes("/components/ui/") ||
      /pages\/(Home|CustomerPortal|PartnerPortal|SharedPlanPage|ConfirmIntake|LegalPage)\.tsx$/.test(norm) ||
      /(App|LeadInboxPanel|PartnerTokenIssuer|AdminAuth)\.tsx$/.test(norm);
  };

  let customerTsxKoreanLiterals = 0;
  for (const file of tsFiles) {
    if (file.endsWith(".tsx") && isCustomerSurface(file)) {
      const code = fs.readFileSync(file, "utf8");
      const matches = code.match(/["'`][^"'`]*[가-힣]+[^"'`]*["'`]|>[^<>{}]*[가-힣]+[^<>{}]*</g) || [];
      customerTsxKoreanLiterals += matches.length;
    }
  }

  // 3-b. Percent-encoded 한글 은닉 문자열 탐지
  const percentKoreanFiles = [];
  for (const file of tsFiles) {
    const code = fs.readFileSync(file, "utf8");
    const hexMatches = code.match(/(?:%[0-9a-fA-F]{2}){3,}/g) || [];
    for (const m of hexMatches) {
      try {
        const decoded = decodeURIComponent(m);
        if (/[가-힣]/.test(decoded)) {
          percentKoreanFiles.push(`${path.relative(baseDir, file)}: ${m}`);
          break;
        }
      } catch {}
    }
  }

  // 4. 래칫 기준선 확인
  let maxMissingI18nAllowed = 0;
  let maxMissingCodeAllowed = 0;
  let maxCustomerTsxKoreanAllowed = 484;

  if (fs.existsSync(baselinePath)) {
    try {
      const baseline = JSON.parse(fs.readFileSync(baselinePath, "utf8"));
      if (typeof baseline.maxMissingI18nKeys === "number") maxMissingI18nAllowed = baseline.maxMissingI18nKeys;
      if (typeof baseline.maxMissingCodeKeys === "number") maxMissingCodeAllowed = baseline.maxMissingCodeKeys;
      if (typeof baseline.maxCustomerTsxKoreanLiterals === "number") maxCustomerTsxKoreanAllowed = baseline.maxCustomerTsxKoreanLiterals;
    } catch {
      // ignore
    }
  }

  const codePass = missingCodeCalls.length <= maxMissingCodeAllowed;
  const i18nPass = totalI18nMissing <= maxMissingI18nAllowed;
  const identicalPass = totalIdenticalKorean === 0;
  const literalPass = customerTsxKoreanLiterals <= maxCustomerTsxKoreanAllowed;
  const percentPass = percentKoreanFiles.length === 0;

  const errors = [];
  if (!codePass) errors.push(`코드→사전 누락 (${missingCodeCalls.length}건)이 기준선 (${maxMissingCodeAllowed}건) 초과`);
  if (!i18nPass) errors.push(`언어별 미번역 키 (${totalI18nMissing}개)가 기준선 (${maxMissingI18nAllowed}개) 초과`);
  if (!identicalPass) errors.push(`비-ko 로케일 내 한글 복사 미번역 키 (${totalIdenticalKorean}개) 발견`);
  if (!literalPass) errors.push(`고객 TSX 한글 리터럴 (${customerTsxKoreanLiterals}개)이 기준선 (${maxCustomerTsxKoreanAllowed}개) 초과`);
  if (!percentPass) errors.push(`Percent-encoded 한글 은닉 문자열 (${percentKoreanFiles.length}개 파일) 발견: ${percentKoreanFiles.join(", ")}`);

  return {
    pass: codePass && i18nPass && identicalPass && literalPass && percentPass,
    totalCodeMissingCalls: missingCodeCalls.length,
    uniqueCodeMissingKeys: missingCodeUniqueKeys.size,
    dynamicKeysExcluded,
    maxMissingCodeAllowed,
    totalI18nMissing,
    maxMissingI18nAllowed,
    totalIdenticalKorean,
    customerTsxKoreanLiterals,
    maxCustomerTsxKoreanAllowed,
    missingByLang,
    error: errors.join(" / "),
  };
}

// 직접 스크립트로 실행될 때
if (process.argv[1] && process.argv[1].endsWith("check-i18n.mjs")) {
  checkI18n(rootDir).then((res) => {
    console.log(`[check-i18n] 동적 키 제외        : ${res.dynamicKeysExcluded}건 (\${} 포함 템플릿 리터럴)`);
    console.log(`[check-i18n] 코드→사전 누락     : ${res.totalCodeMissingCalls}건 / 허용: ${res.maxMissingCodeAllowed}건`);
    console.log(`[check-i18n] 언어별 미번역       : ${res.totalI18nMissing}건 / 허용: ${res.maxMissingI18nAllowed}건`);
    console.log(`[check-i18n] 비-ko 한글 복사     : ${res.totalIdenticalKorean}건 (목표: 0)`);
    console.log(`[check-i18n] 고객 TSX 한글 리터럴: ${res.customerTsxKoreanLiterals}건 / 기준: ${res.maxCustomerTsxKoreanAllowed}건`);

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
