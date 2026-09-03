import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function checkPublicProcedures(baseDir) {
  const routersDir = path.join(baseDir, "server", "routers");
  const whitelistPath = path.join(baseDir, "scripts", "harness", "public-procedures.json");

  if (!fs.existsSync(whitelistPath)) {
    return {
      name: "공개 프로시저 허용목록",
      pass: false,
      error: `화이트리스트 파일이 존재하지 않습니다: ${whitelistPath}`,
    };
  }

  const whitelist = JSON.parse(fs.readFileSync(whitelistPath, "utf8"));
  const whitelistSet = new Set(whitelist);

  if (!fs.existsSync(routersDir)) {
    return {
      name: "공개 프로시저 허용목록",
      pass: false,
      error: `routers 디렉토리를 찾을 수 없습니다: ${routersDir}`,
    };
  }

  const files = fs.readdirSync(routersDir).filter((f) => f.endsWith(".ts") && !f.includes(".test."));
  const found = [];
  const unauthorized = [];

  for (const f of files) {
    const filePath = path.join(routersDir, f);
    const content = fs.readFileSync(filePath, "utf8");
    const rName = path.basename(f, ".ts").replace(/Router$/, "");
    const lines = content.split("\n");

    for (const line of lines) {
      const match = line.match(/^\s*([a-zA-Z0-9_]+)\s*:\s*publicProcedure/);
      if (match) {
        const fullProc = `${rName}.${match[1]}`;
        found.push(fullProc);
        if (!whitelistSet.has(fullProc)) {
          unauthorized.push(fullProc);
        }
      }
    }
  }

  found.sort();

  if (unauthorized.length > 0) {
    return {
      name: "공개 프로시저 허용목록",
      pass: false,
      error: `허가되지 않은 publicProcedure 발견 (${unauthorized.length}개): ${unauthorized.join(", ")}`,
      found,
      unauthorized,
    };
  }

  return {
    name: "공개 프로시저 허용목록",
    pass: true,
    count: found.length,
    found,
  };
}

// CLI 실행 지원
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  const projectRoot = path.resolve(__dirname, "..", "..");
  checkPublicProcedures(projectRoot).then((res) => {
    if (res.pass) {
      console.log(`✅ [PASS] 공개 프로시저 허용목록 검증 완료 (총 ${res.count}개 공인 프로시저 확인)`);
      process.exit(0);
    } else {
      console.error(`❌ [FAIL] 공개 프로시저 허용목록 위반:\n${res.error}`);
      if (res.unauthorized) {
        console.error("위반 목록:", res.unauthorized);
      }
      process.exit(1);
    }
  }).catch((err) => {
    console.error("검사 스크립트 실행 중 에러:", err);
    process.exit(1);
  });
}
