import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import ts from "typescript";
import { findPublicProcedureProps } from "../ds/scan/entrypoints.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function checkPublicProcedures(baseDir) {
  const routersDir = path.join(baseDir, "server", "routers");
  const systemRouterPath = path.join(baseDir, "server", "_core", "systemRouter.ts");
  const whitelistPath = path.join(baseDir, "scripts", "harness", "public-procedures.json");

  if (!fs.existsSync(whitelistPath)) {
    return { name: "공개 프로시저 허용목록", pass: false, error: `화이트리스트 파일이 존재하지 않습니다: ${whitelistPath}` };
  }

  const whitelist = JSON.parse(fs.readFileSync(whitelistPath, "utf8"));
  const whitelistSet = new Set(whitelist);

  if (!fs.existsSync(routersDir)) {
    return { name: "공개 프로시저 허용목록", pass: false, error: `routers 디렉토리를 찾을 수 없습니다: ${routersDir}` };
  }

  const files = fs.readdirSync(routersDir).filter((f) => f.endsWith(".ts") && !f.includes(".test.") && !f.includes(".spec."));
  const targets = files.map((f) => ({ path: path.join(routersDir, f), rName: path.basename(f, ".ts").replace(/Router$/, "") }));

  if (fs.existsSync(systemRouterPath) && !systemRouterPath.includes(".test.")) {
    targets.push({ path: systemRouterPath, rName: "system" });
  }

  const found = [];
  const unauthorized = [];

  for (const target of targets) {
    const code = fs.readFileSync(target.path, "utf8").replace(/^\uFEFF/, "");
    const sf = ts.createSourceFile(target.path, code, ts.ScriptTarget.Latest, true);
    const props = findPublicProcedureProps(sf);
    for (const p of props) {
      const fullProc = `${target.rName}.${p.name}`;
      found.push(fullProc);
      if (!whitelistSet.has(fullProc)) {
        unauthorized.push(fullProc);
      }
    }
  }

  found.sort();
  const foundSet = new Set(found);
  const dead = whitelist.filter((item) => !foundSet.has(item));

  if (unauthorized.length > 0 || dead.length > 0) {
    const errs = [];
    if (unauthorized.length > 0) errs.push(`허가되지 않은 publicProcedure 발견 (${unauthorized.length}개): ${unauthorized.join(", ")}`);
    if (dead.length > 0) errs.push(`죽은 허용목록 항목 발견 (${dead.length}개): ${dead.join(", ")}`);
    return {
      name: "공개 프로시저 허용목록",
      pass: false,
      error: errs.join(" / "),
      found,
      unauthorized,
      dead,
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
      process.exit(1);
    }
  }).catch((err) => {
    console.error("검사 스크립트 실행 중 에러:", err);
    process.exit(1);
  });
}
