import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

export async function checkStaticShellGate(baseDir = rootDir) {
  const targetLangs = ["ko", "en"];
  const errors = [];

  for (const lang of targetLangs) {
    const candidates = [
      path.join(baseDir, "dist", "public", lang, "index.html"),
      path.join(baseDir, "dist", lang, "index.html"),
      path.join(baseDir, "dist", "public", "index.html"),
      path.join(baseDir, "dist", "index.html"),
    ];

    let filePath = "";
    if (lang === "ko") {
      filePath = candidates.find((p) => fs.existsSync(p)) || "";
    } else {
      filePath = [
        path.join(baseDir, "dist", "public", lang, "index.html"),
        path.join(baseDir, "dist", lang, "index.html"),
      ].find((p) => fs.existsSync(p)) || "";
    }

    if (!filePath || !fs.existsSync(filePath)) {
      return {
        name: "에이전트 친화 정적 셸 검사 (check-static-shell)",
        pass: false,
        error: `정적 셸 파일 누락: ${lang} (${filePath || "not found"})`,
      };
    }

    const html = fs.readFileSync(filePath, "utf8");

    // 1. <h1> 태그 정확히 1개
    const h1Matches = html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/gi) || [];
    if (h1Matches.length !== 1) {
      errors.push(`${lang}: <h1> 태그가 정확히 1개여야 함 (발견: ${h1Matches.length}개)`);
    }

    // 2. application/ld+json 스크립트 블록 최소 2개 이상
    const jsonLdScripts = html.match(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
    if (jsonLdScripts.length < 2) {
      errors.push(`${lang}: application/ld+json 스크립트가 최소 2개 이상이어야 함 (발견: ${jsonLdScripts.length}개)`);
    }

    // 3. Organization 스키마 존재 및 JSON 파싱 검증
    let hasOrg = false;
    for (const scriptTag of jsonLdScripts) {
      const match = scriptTag.match(/<script\b[^>]*>([\s\S]*?)<\/script>/i);
      if (match && match[1]) {
        try {
          const parsed = JSON.parse(match[1].trim());
          if (parsed["@type"] === "Organization") {
            hasOrg = true;
          }
        } catch (err) {
          errors.push(`${lang}: JSON-LD 파싱 실패: ${err.message}`);
        }
      }
    }

    if (!hasOrg) {
      errors.push(`${lang}: JSON-LD 내 Organization @type 스키마 누락`);
    }
  }

  if (errors.length > 0) {
    return {
      name: "에이전트 친화 정적 셸 검사 (check-static-shell)",
      pass: false,
      error: errors.join(" / "),
    };
  }

  return {
    name: "에이전트 친화 정적 셸 검사 (check-static-shell)",
    pass: true,
  };
}

if (process.argv[1] && process.argv[1].endsWith("check-static-shell.mjs")) {
  checkStaticShellGate()
    .then((res) => {
      if (res.pass) {
        console.log(`✅ [check-static-shell] PASS: ${res.name}`);
        process.exit(0);
      } else {
        console.error(`❌ [check-static-shell] FAIL: ${res.error}`);
        process.exit(1);
      }
    })
    .catch((err) => {
      console.error("❌ [check-static-shell] Error:", err);
      process.exit(1);
    });
}
