import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const defaultBaseDir = path.resolve(__dirname, "..");

const GATE_NAME = "로케일 문자셋 검사 (check-locale-script)";

// 한글: 완성형(가-힣: \uAC00-\uD7AF), 조합형 자모(ᄀ-ᇿ: \u1100-\u11FF), 호환 자모(ㄱ-ㆎ: \u3130-\u318F)
const HANGUL_REGEX = /[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/g;
// 가나: ぁ-ゖ(\u3041-\u3096), ァ-ヺ(\u30A1-\u30FA), ー(\u30FC), ｦ-ﾝ(\uFF66-\uFF9D)
// ・(U+30FB), 。(U+3002), 「(U+300C), 」(U+300D) 등 문장부호 제외
const KANA_REGEX = /[\u3041-\u3096\u30A1-\u30FA\u30FC\uFF66-\uFF9D]/g;
// 태국문자: ฀-๿(\u0E00-\u0E7F)
const THAI_REGEX = /[\u0E00-\u0E7F]/g;

export function checkLocaleScriptGate(baseDir = defaultBaseDir, options = {}) {
  const localesDir = options.localesDir || path.join(baseDir, "client", "src", "locales");

  if (!fs.existsSync(localesDir)) {
    return {
      name: GATE_NAME,
      pass: false,
      error: `로케일 디렉터리가 존재하지 않습니다: ${localesDir}`,
    };
  }

  let fileNames;
  try {
    fileNames = fs.readdirSync(localesDir).filter((f) => f.endsWith(".json"));
  } catch (err) {
    return {
      name: GATE_NAME,
      pass: false,
      error: `로케일 디렉터리 읽기 실패: ${err.message}`,
    };
  }

  if (fileNames.length === 0) {
    return {
      name: GATE_NAME,
      pass: false,
      error: `로케일 파일이 없습니다 (${localesDir} 에 .json 파일 없음)`,
    };
  }

  const violations = [];
  const parseErrors = [];
  let nonStringCount = 0;
  let totalKeysChecked = 0;

  for (const fileName of fileNames) {
    const filePath = path.join(localesDir, fileName);
    const locale = path.basename(fileName, ".json");

    let raw;
    try {
      raw = fs.readFileSync(filePath, "utf-8");
    } catch (err) {
      parseErrors.push(`파일 읽기 실패 [${fileName}]: ${err.message}`);
      continue;
    }

    const cleanContent = raw.replace(/^\uFEFF/, "");
    let dict;
    try {
      dict = JSON.parse(cleanContent);
    } catch (err) {
      parseErrors.push(`JSON 파싱 실패 [${fileName}]: ${err.message}`);
      continue;
    }

    if (!dict || typeof dict !== "object" || Array.isArray(dict)) {
      parseErrors.push(`최상위가 객체가 아님 [${fileName}]`);
      continue;
    }

    for (const [key, val] of Object.entries(dict)) {
      if (typeof val !== "string") {
        nonStringCount++;
        continue;
      }

      totalKeysChecked++;

      // 1. 한글 검사 (ko 외 로케일에서 발견 시 위반)
      if (locale !== "ko") {
        const matches = val.match(HANGUL_REGEX);
        if (matches) {
          const chars = Array.from(new Set(matches)).join("");
          violations.push({ locale, key, script: "한글", chars, snippet: val });
        }
      }

      // 2. 가나 검사 (ja 외 로케일에서 발견 시 위반)
      if (locale !== "ja") {
        const matches = val.match(KANA_REGEX);
        if (matches) {
          const chars = Array.from(new Set(matches)).join("");
          violations.push({ locale, key, script: "가나", chars, snippet: val });
        }
      }

      // 3. 태국문자 검사 (th 외 로케일에서 발견 시 위반)
      if (locale !== "th") {
        const matches = val.match(THAI_REGEX);
        if (matches) {
          const chars = Array.from(new Set(matches)).join("");
          violations.push({ locale, key, script: "태국문자", chars, snippet: val });
        }
      }
    }
  }

  if (nonStringCount > 0) {
    console.log(`[check-locale-script] 문자열이 아닌 값 ${nonStringCount}건 건너뜀`);
  }

  const allFailures = [];
  if (parseErrors.length > 0) {
    allFailures.push(...parseErrors);
  }
  if (violations.length > 0) {
    const formatted = violations.map(
      (v) => `  - [${v.locale}] ${v.key}: ${v.script} 혼입 ('${v.chars}') -> "${v.snippet.length > 80 ? v.snippet.slice(0, 80) + "..." : v.snippet}"`
    );
    allFailures.push(...formatted);
  }

  if (allFailures.length > 0) {
    return {
      name: GATE_NAME,
      pass: false,
      error: `총 ${allFailures.length}건의 로케일 문자셋 위반 및 오류 발견:\n${allFailures.join("\n")}`,
    };
  }

  console.log(`[check-locale-script] ${fileNames.length}개 로케일 파일, 총 ${totalKeysChecked}개 키 검사 완료 (위반 0건)`);
  return { name: GATE_NAME, pass: true };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const customTarget = process.argv[2] ? path.resolve(process.argv[2]) : defaultBaseDir;
  const isDirectLocalesDir = fs.existsSync(customTarget) && !fs.existsSync(path.join(customTarget, "client"));
  const options = isDirectLocalesDir ? { localesDir: customTarget } : {};
  const result = checkLocaleScriptGate(customTarget, options);
  if (result.pass) {
    console.log(`✅ [check-locale-script] PASS: 로케일 문자셋 검사를 통과했습니다.`);
    process.exit(0);
  } else {
    console.error(`❌ [check-locale-script] FAIL:\n${result.error}`);
    process.exit(1);
  }
}
