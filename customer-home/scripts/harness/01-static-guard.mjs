import fs from "fs";
import path from "path";
import { execSync } from "child_process";

export async function runStaticGuard(baseDir) {
  const results = { name: "1계층: 정적 무결성 & 타입 & 테스트 가드", score: 0, maxScore: 35, errors: [] };

  // 1. TypeScript 엄격 컴파일 검사 (10점)
  try {
    const tscCmd = process.platform === "win32" ? "npx.cmd tsc --noEmit" : "npx tsc --noEmit";
    execSync(tscCmd, { cwd: baseDir, stdio: "pipe" });
    results.score += 10;
  } catch (err) {
    const out = err.stdout ? err.stdout.toString() : err.message;
    results.errors.push(`TypeScript 컴파일 오류 (tsc --noEmit): ${out.slice(0, 300)}`);
  }

  // 2. 단위 및 통합 테스트 전건 통과 검사 (10점)
  try {
    const testCmd = process.platform === "win32" ? "npx.cmd vitest run" : "npx vitest run";
    execSync(testCmd, { cwd: baseDir, stdio: "pipe" });
    results.score += 10;
  } catch (err) {
    const out = err.stdout ? err.stdout.toString() : err.message;
    results.errors.push(`테스트 스위트 실패 (vitest run): ${out.slice(0, 300)}`);
  }

  // 3. 200줄 룰 전수 검사 (5점)
  const clientDir = path.join(baseDir, "client", "src");
  const serverDir = path.join(baseDir, "server");
  const overFiles = [];

  function scanTargetDir(dir) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const ent of entries) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory() && !["node_modules", "dist", ".git", "ui", "_core"].includes(ent.name)) {
        scanTargetDir(full);
      } else if (ent.isFile() && /\.(tsx?)$/.test(ent.name) && !ent.name.includes(".test.") && !ent.name.includes(".d.ts")) {
        const rel = path.relative(baseDir, full);
        const isAdminOrServer = rel.includes("pages\\Admin") || rel.includes("pages/Admin") || rel.includes("components\\admin") || rel.includes("components/admin") || rel.includes("server\\routers") || rel.includes("server/routers");
        if (isAdminOrServer) {
          const content = fs.readFileSync(full, "utf8");
          const lines = content.split("\n").length;
          if (lines > 200) {
            overFiles.push({ file: rel, lines });
          }
        }
      }
    }
  }

  scanTargetDir(clientDir);
  scanTargetDir(serverDir);

  if (overFiles.length === 0) {
    results.score += 5;
  } else {
    results.errors.push(`200줄 초과 파일 발견 (${overFiles.length}개): ` + overFiles.map((f) => `${f.file} (${f.lines}줄)`).join(", "));
  }

  // 4. esbuild 프로덕션 서버 번들링 검사 (5점)
  try {
    const buildCmd = process.platform === "win32"
      ? "npx.cmd esbuild server/_core/index.ts --platform=node --packages=external --bundle --format=esm --outdir=dist"
      : "npx esbuild server/_core/index.ts --platform=node --packages=external --bundle --format=esm --outdir=dist";
    execSync(buildCmd, { cwd: baseDir, stdio: "pipe" });
    results.score += 5;
  } catch (err) {
    results.errors.push(`서버 esbuild 번들링 실패: ${err.message}`);
  }

  // 5. tRPC 라우터 100% 바인딩 검사 (5점)
  try {
    const routersDir = path.join(serverDir, "routers");
    const routerIndex = path.join(serverDir, "routers.ts");
    const indexContent = fs.readFileSync(routerIndex, "utf8");
    const routerFiles = fs.readdirSync(routersDir).filter((f) => f.endsWith(".ts") && !f.includes(".test."));
    const unlinked = [];

    for (const rf of routerFiles) {
      const base = path.basename(rf, ".ts");
      if (!indexContent.includes(base)) {
        unlinked.push(rf);
      }
    }

    if (unlinked.length === 0) {
      results.score += 5;
    } else {
      results.errors.push(`routers.ts에 미등록된 라우터 발견: ${unlinked.join(", ")}`);
    }
  } catch (err) {
    results.errors.push(`tRPC 라우터 바인딩 검사 오류: ${err.message}`);
  }

  // 6. ESM 상대 경로 import .js 확장자 누락 전수 검사 (필수 게이트)
  const missingJsImports = [];
  function checkJsImports(dir) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const ent of entries) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory() && !["node_modules", "dist", ".git"].includes(ent.name)) {
        checkJsImports(full);
      } else if (ent.isFile() && ent.name.endsWith(".ts") && !ent.name.includes(".test.") && !ent.name.includes(".d.ts")) {
        const content = fs.readFileSync(full, "utf8");
        const lines = content.split("\n");
        lines.forEach((line, idx) => {
          const match = line.match(/from\s+['"](\.[^'"]+)['"]/);
          if (match) {
            const imp = match[1];
            if (!imp.endsWith(".js") && !imp.endsWith(".json") && !imp.endsWith(".css")) {
              missingJsImports.push(`${path.relative(baseDir, full)}:${idx + 1} -> ${imp}`);
            }
          }
        });
      }
    }
  }
  checkJsImports(serverDir);

  if (missingJsImports.length > 0) {
    results.errors.push(`ESM .js 확장자 누락 import 발견 (${missingJsImports.length}개): ` + missingJsImports.join(", "));
  }

  return results;
}
