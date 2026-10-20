import fs from "fs";
import path from "path";
import { execSync } from "child_process";
import { checkI18n } from "../check-i18n.mjs";
import { checkLineLimit } from "./line-limit.mjs";

export function extractFailedTestFiles(output, max = 30) {
  if (!output || typeof output !== "string") return [];
  const files = new Set();
  for (const m of output.matchAll(/(?:FAIL|❯)\s+([^\s>(]+\.(?:test|spec)\.[jt]sx?)/g)) {
    files.add(m[1].replace(/\\/g, "/"));
    if (files.size >= max) break;
  }
  return Array.from(files).slice(0, max);
}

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
    const testCmd = process.platform === "win32" ? "npx.cmd vitest run --testTimeout=20000" : "npx vitest run --testTimeout=20000";
    execSync(testCmd, { cwd: baseDir, stdio: "pipe" });
    gates.push({ name: "단위 및 통합 테스트 전건 통과 (vitest run)", pass: true });
  } catch (err) {
    const out = err.stdout ? err.stdout.toString() : err.message;
    const failedFiles = extractFailedTestFiles(out, 30);
    const errorMsg = failedFiles.length > 0 ? `실패 시험 (${failedFiles.length}개): ${failedFiles.join(", ")}` : out.slice(0, 300);
    gates.push({ name: "단위 및 통합 테스트 전건 통과 (vitest run)", pass: false, error: errorMsg });
  }

  // 3. 200줄 룰 래칫 검사
  const lineLimitGate = await checkLineLimit(baseDir);
  gates.push(lineLimitGate);


  // 4. esbuild 프로덕션 서버 번들링 검사
  try {
    const buildCmd = process.platform === "win32"
      ? "npx.cmd esbuild server/_core/index.ts --platform=node --packages=external --bundle --format=esm --outdir=server-dist/server"
      : "npx esbuild server/_core/index.ts --platform=node --packages=external --bundle --format=esm --outdir=server-dist/server";
    execSync(buildCmd, { cwd: baseDir, stdio: "pipe" });
    gates.push({ name: "esbuild 프로덕션 서버 번들링", pass: true });
  } catch (err) {
    gates.push({ name: "esbuild 프로덕션 서버 번들링", pass: false, error: err.message });
  }

  // 5. tRPC 라우터 100% 바인딩 검사
  const serverDir = path.join(baseDir, "server");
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

  // 8. 상담 컬렉션 리터럴 금지 검사
  const illegalCollectionLiterals = [];
  function checkCollectionLiterals(dir) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const ent of entries) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory() && !["node_modules", "dist", ".git"].includes(ent.name)) {
        checkCollectionLiterals(full);
      } else if (ent.isFile() && ent.name.endsWith(".ts") && !ent.name.includes(".test.")) {
        const rel = path.relative(baseDir, full).replace(/\\/g, "/");
        if (rel.endsWith("collections.ts")) continue;
        const content = fs.readFileSync(full, "utf8");
        if (/collection\(\s*["']consultations["']\s*\)/.test(content)) {
          illegalCollectionLiterals.push(rel);
        }
      }
    }
  }
  checkCollectionLiterals(serverDir);

  if (illegalCollectionLiterals.length === 0) {
    gates.push({ name: "상담 컬렉션 리터럴 금지", pass: true });
  } else {
    gates.push({
      name: "상담 컬렉션 리터럴 금지",
      pass: false,
      error: `collection("consultations") 리터럴 발견 (${illegalCollectionLiterals.length}개): ` + illegalCollectionLiterals.join(", "),
    });
  }

  // 9. React 훅 순서(조기 반환 뒤 훅 금지)
  try {
    execSync("node scripts/check-hooks-order.mjs", { cwd: baseDir, stdio: "pipe" });
    gates.push({ name: "React 훅 순서(조기 반환 뒤 훅 금지)", pass: true });
  } catch (err) {
    const out = err.stdout ? err.stdout.toString() : err.message;
    gates.push({ name: "React 훅 순서(조기 반환 뒤 훅 금지)", pass: false, error: out.slice(0, 300) });
  }

  // 10-12. Supabase 통일 W1 게이트 (fs-classify, fs-adapter-guard, tx-ledger)
  const dbGates = [
    { name: "컬렉션 분류(fs-classify)", cmd: "node scripts/db/classify-collections.mjs --check" },
    { name: "단순 어댑터 우회(fs-adapter-guard --selftest + 실검사)", cmd: "node scripts/db/fs-adapter-guard.mjs --selftest && node scripts/db/fs-adapter-guard.mjs" },
    { name: "트랜잭션 원장(tx-ledger)", cmd: "node scripts/db/tx-ledger-check.mjs" },
  ];
  for (const g of dbGates) {
    try {
      execSync(g.cmd, { cwd: baseDir, stdio: "pipe" });
      gates.push({ name: g.name, pass: true });
    } catch (err) {
      const out = err.stdout ? err.stdout.toString() : err.message;
      gates.push({ name: g.name, pass: false, error: out.slice(0, 300) });
    }
  }

  return { name: "1계층: 정적 무결성 & 타입 & 테스트 가드", gates };
}

