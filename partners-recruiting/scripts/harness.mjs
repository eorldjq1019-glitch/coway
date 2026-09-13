import fs from "fs";
import path from "path";
import { execSync } from "child_process";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const baseDir = path.resolve(__dirname, "..");
const isWin = process.platform === "win32";
const npmCmd = isWin ? "npm.cmd" : "npm";
const binDir = path.resolve(baseDir, "node_modules/.bin");
const env = { ...process.env, PATH: binDir + path.delimiter + (process.env.PATH || "") };

function runCmd(cmd) {
  try {
    execSync(cmd, { cwd: baseDir, env, stdio: "pipe", shell: true, encoding: "utf8" });
    return { pass: true };
  } catch (err) {
    const out = (err.stdout?.toString() || "") + "\n" + (err.stderr?.toString() || "") + "\n" + (err.message || "");
    return { pass: false, error: out.trim().slice(0, 500) };
  }
}

function checkLineGuard() {
  const bp = path.join(baseDir, "scripts/harness/line-limit-baseline.json");
  if (!fs.existsSync(bp)) return { pass: false, error: "line-limit-baseline.json 없음" };
  const baseline = JSON.parse(fs.readFileSync(bp, "utf8"));
  const maxAllowed = baseline.maxOver200Files ?? baseline.count ?? 0;
  const overFiles = [];
  function scan(dir) {
    if (!fs.existsSync(dir)) return;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory() && !["node_modules", "dist", ".git"].includes(ent.name)) scan(full);
      else if (ent.isFile() && (ent.name.endsWith(".ts") || ent.name.endsWith(".tsx"))) {
        const lines = fs.readFileSync(full, "utf8").replace(/\r?\n$/, "").split("\n").length;
        if (lines > 200) overFiles.push({ rel: path.relative(baseDir, full).replaceAll("\\", "/"), lines });
      }
    }
  }
  ["client/src", "server"].forEach((d) => scan(path.join(baseDir, d)));
  if (overFiles.length > maxAllowed) {
    return {
      pass: false,
      error: `200줄 초과 파일 개수(${overFiles.length}개)가 baseline(${maxAllowed}개)을 초과했습니다: ` +
        overFiles.map((f) => `${f.rel} (${f.lines}줄)`).join(", ")
    };
  }
  return { pass: true, detail: `200줄 초과 파일 ${overFiles.length}개 / baseline ${maxAllowed}개 이하 준수` };
}

function checkAudit() {
  const bp = path.join(baseDir, "scripts/harness/audit-baseline.json");
  if (!fs.existsSync(bp)) return { pass: false, error: "audit-baseline.json 없음" };
  const baseline = JSON.parse(fs.readFileSync(bp, "utf8"));
  const maxAllowed = baseline.totalHighCritical ?? (baseline.high + baseline.critical) ?? 0;
  let jsonStr = "";
  try {
    jsonStr = execSync(`${npmCmd} audit --json`, { cwd: baseDir, stdio: ["pipe", "pipe", "pipe"], encoding: "utf8" });
  } catch (err) {
    jsonStr = err.stdout?.toString() || "";
    if (!jsonStr) {
      const out = (err.stderr?.toString() || "") + " " + (err.message || "");
      if (/ETIMEDOUT|ENOTFOUND|ECONNRESET|ECONNREFUSED|EAI_AGAIN/i.test(out) && !process.env.CI) {
        return { pass: true, skipped: true, detail: "네트워크 불가로 스킵" };
      }
      return { pass: false, error: `npm audit 실행 실패: ${out.slice(0, 200)}` };
    }
  }
  try {
    const data = JSON.parse(jsonStr);
    const high = data.metadata?.vulnerabilities?.high || 0;
    const critical = data.metadata?.vulnerabilities?.critical || 0;
    const total = high + critical;
    if (total > maxAllowed) {
      return { pass: false, error: `high+critical 취약점 ${total}건(high ${high}, critical ${critical})이 baseline(${maxAllowed}건)을 초과했습니다.` };
    }
    return { pass: true, detail: `high ${high}건, critical ${critical}건 (총 ${total}건 / baseline ${maxAllowed}건 이하 준수)` };
  } catch (e) {
    return { pass: false, error: "npm audit JSON 파싱 실패: " + e.message };
  }
}

const GATES = [
  { id: 1, name: "typecheck", cmd: "npm run check", run: () => runCmd("npm run check") },
  { id: 2, name: "fake-fallback", cmd: "npm run check:fake-fallback", run: () => runCmd("npm run check:fake-fallback") },
  { id: 3, name: "i18n", cmd: "npm run check:i18n", run: () => runCmd("npm run check:i18n") },
  { id: 4, name: "assets", cmd: "npm run check:assets", run: () => runCmd("npm run check:assets") },
  { id: 5, name: "prebuild-test", cmd: "node scripts/prebuild.test.mjs", run: () => runCmd("node scripts/prebuild.test.mjs") },
  { id: 6, name: "build", cmd: "npm run prebuild && vite build && node scripts/build-jsonld.mjs", run: () => runCmd("npm run prebuild && vite build && node scripts/build-jsonld.mjs") },
  { id: 7, name: "brand", cmd: "npm run check:brand", run: () => runCmd("npm run check:brand") },
  { id: 8, name: "test", cmd: "vitest run", run: () => runCmd("vitest run") },
  { id: 9, name: "line-guard", cmd: "client/src·server 200줄 초과 래칫", run: checkLineGuard },
  { id: 10, name: "audit", cmd: "npm audit high+critical 래칫", run: checkAudit }
];

async function main() {
  console.log("\n============================================================");
  console.log("🛡️  [PARTNERS PLATFORM] 검증 하네스 (Verification Harness)");
  console.log("============================================================\n");
  const overallStart = Date.now();
  const results = [];
  let passed = 0;
  let failed = 0;

  const target = process.argv[2];
  const activeGates = target ? GATES.filter((g) => String(g.id) === target || g.name === target) : GATES;

  for (const g of activeGates) {
    const t0 = Date.now();
    const res = await g.run();
    const sec = ((Date.now() - t0) / 1000).toFixed(2);
    const item = { ...g, ...res, elapsed: `${sec}s` };
    results.push(item);
    if (res.pass) {
      passed++;
      const tag = res.skipped ? "⚠️  SKIP" : "✅ PASS";
      console.log(`  ${tag} : ${g.id}. ${g.name} (${item.elapsed})${res.detail ? ` - ${res.detail}` : ""}`);
    } else {
      failed++;
      console.log(`  ❌ FAIL : ${g.id}. ${g.name} (${item.elapsed})`);
      if (res.error) console.log(`      ⚠️  ${res.error}`);
    }
  }

  const totalSec = ((Date.now() - overallStart) / 1000).toFixed(2);
  console.log("\n------------------------------------------------------------");
  console.log(`📊  검증 결과: 총 ${activeGates.length}개 게이트 중 ${passed}개 통과 / ${failed}개 실패 (소요 시간: ${totalSec}초)`);
  console.log("------------------------------------------------------------\n");

  console.log("| # | 게이트 | 상태 | 소요 시간 | 명령/내용 |");
  console.log("|---|---|---|---|---|");
  for (const r of results) {
    const status = r.pass ? (r.skipped ? "⚠️ SKIP" : "✅ PASS") : "❌ FAIL";
    console.log(`| ${r.id} | ${r.name} | ${status} | ${r.elapsed} | \`${r.cmd}\` |`);
  }
  console.log("");

  if (failed === 0) {
    console.log("🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.\n");
    process.exit(0);
  } else {
    console.error(`🚨  [검증 실패] ${failed}개 게이트에서 오류가 발생했습니다.\n`);
    for (const r of results.filter((x) => !x.pass)) {
      console.error(`  - [${r.name}] ${r.error || "실패"}`);
    }
    console.error("\n");
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("하네스 실행 중 크래시 발생:", err);
  process.exit(1);
});
