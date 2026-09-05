import path from "path";
import { execSync } from "child_process";

export async function runBusinessGuard(baseDir) {
  const runner = process.platform === "win32" ? "npx.cmd tsx" : "npx tsx";
  const scriptPath = path.join(baseDir, "scripts", "harness", "02-business-guard.ts");
  try {
    const rawOutput = execSync(`${runner} "${scriptPath}" --run-child`, {
      cwd: baseDir,
      env: { ...process.env, NODE_ENV: "test", VITE_FIREBASE_PROJECT_ID: process.env.VITE_FIREBASE_PROJECT_ID || "test-coway-project" },
      stdio: ["pipe", "pipe", "pipe"],
    }).toString("utf8");

    const startIdx = rawOutput.indexOf("{");
    const endIdx = rawOutput.lastIndexOf("}");
    const jsonStr = rawOutput.slice(startIdx, endIdx + 1);
    return JSON.parse(jsonStr);
  } catch (err) {
    const out = err.stdout ? err.stdout.toString() : err.message;
    return {
      name: "2계층: 비즈니스 산식 & 보안 가드",
      gates: [{ name: "비즈니스 및 보안 가드 실행", pass: false, error: `실행 실패: ${out}` }],
    };
  }
}
