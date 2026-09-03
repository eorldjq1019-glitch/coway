import fs from "fs";
import path from "path";
import { execSync } from "child_process";
import { checkI18n } from "../check-i18n.mjs";

export async function runStaticGuard(baseDir) {
  const gates = [];

  // 1. TypeScript 엄격 컴파일 검사
  try {
    const tscCmd = process.platform === "win32" ? "npx.cmd tsc --noEmit" : "npx tsc --noEmit";
    execSync(tscCmd, { cwd: baseDir, stdio: "pipe" });
    gates.push({ name: "TypeScript 엄격 컴파일 (tsc --noEmit)", pass: true });
  } catch (err) {
    const out = err.stdout ? err.stdout.toString() : err.message;
    gates.push({ name: "TypeScript 엄격 컴파일 (tsc --noEmit)", pass: false, error: out.slice(0, 300) });
  }

  // 2. 단위 및 통합 테스트 전건 통과 검사
  try {
    const testCmd = process.platform === "win32" ? "npx.cmd vitest run" : "npx vitest run";
    execSync(testCmd, { cwd: baseDir, stdio: "pipe" });
    gates.push({ name: "단위 및 통합 테스트 전건 통과 (vitest run)", pass: true });
  } catch (err) {
    const out = err.stdout ? err.stdout.toString() : err.message;
    gates.push({ name: "단위 및 통합 테스트 전건 통과 (vitest run)", pass: false, error: out.slice(0, 300) });
  }

  // 3. 200줄 룰 전수 검사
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
    gates.push({ name: "200줄 단일 책임 원칙 준수", pass: true });
  } else {
    gates.push({
      name: "200줄 단일 책임 원칙 준수",
      pass: false,
      error: `200줄 초과 파일 발견 (${overFiles.length}개): ` + overFiles.map((f) => `${f.file} (${f.lines}줄)`).join(", "),
    });
  }

  // 4. esbuild 프로덕션 서버 번들링 검사
  try {
    const buildCmd = process.platform === "win32"
      ? "npx.cmd esbuild server/_core/index.ts --platform=node --packages=external --bundle --format=esm --outdir=dist/server"
      : "npx esbuild server/_core/index.ts --platform=node --packages=external --bundle --format=esm --outdir=dist/server";
    execSync(buildCmd, { cwd: baseDir, stdio: "pipe" });
    gates.push({ name: "esbuild 프로덕션 서버 번들링", pass: true });
  } catch (err) {
    gates.push({ name: "esbuild 프로덕션 서버 번들링", pass: false, error: err.message });
  }

  // 5. tRPC 라우터 100% 바인딩 검사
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
      gates.push({ name: "tRPC 라우터 100% 바인딩", pass: true });
    } else {
      gates.push({ name: "tRPC 라우터 100% 바인딩", pass: false, error: `routers.ts에 미등록된 라우터 발견: ${unlinked.join(", ")}` });
    }
  } catch (err) {
    gates.push({ name: "tRPC 라우터 100% 바인딩", pass: false, error: err.message });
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

  if (missingJsImports.length === 0) {
    gates.push({ name: "ESM 상대 경로 import .js 확장자 누락 검사", pass: true });
  } else {
    gates.push({
      name: "ESM 상대 경로 import .js 확장자 누락 검사",
      pass: false,
      error: `ESM .js 확장자 누락 import 발견 (${missingJsImports.length}개): ` + missingJsImports.join(", "),
    });
  }

  // 7. 다국어 사전 키 누락 래칫 검사
  try {
    const i18nRes = await checkI18n(baseDir);
    if (i18nRes.pass) {
      gates.push({ name: "다국어 사전 키 누락 래칫 검사 (check-i18n)", pass: true });
    } else {
      gates.push({ name: "다국어 사전 키 누락 래칫 검사 (check-i18n)", pass: false, error: i18nRes.error });
    }
  } catch (err) {
    gates.push({ name: "다국어 사전 키 누락 래칫 검사 (check-i18n)", pass: false, error: err.message });
  }

  return { name: "1계층: 정적 무결성 & 타입 & 테스트 가드", gates };
}

