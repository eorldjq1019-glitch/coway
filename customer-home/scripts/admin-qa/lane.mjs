import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn, spawnSync, execSync } from "node:child_process";
import { currentHead } from "../qa-commit.mjs";
import { shouldStamp } from "./lane-stamp.mjs";
export { shouldStamp } from "./lane-stamp.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.resolve(__dirname, "../..");
const COWAY_ROOT = path.resolve(APP_DIR, "..");

export const STAGE_TIMEOUT_MS = {
  "routes-all": 6 * 60e3,
  "write-safe": 20 * 60e3,
  destructive: 20 * 60e3,
  external: 6 * 60e3,
  integration: 5 * 60e3,
};

export function getListeningPids(ports) {
  const pids = new Map();
  try {
    const out = execSync("netstat -ano -p tcp", { encoding: "utf8" });
    for (const line of out.split("\n")) {
      if (!line.includes("LISTENING")) continue;
      for (const port of ports) {
        const match = line.match(new RegExp(`[:.]${port}\\s+.*\\s+LISTENING\\s+(\\d+)`));
        if (match?.[1]) pids.set(port, parseInt(match[1], 10));
      }
    }
  } catch {}
  return pids;
}

export async function reclaimPorts(ports, maxWaitMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    const active = getListeningPids(ports);
    if (active.size === 0) return true;
    for (const [, pid] of active) {
      try { spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore" }); } catch {}
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  return getListeningPids(ports).size === 0;
}

export async function isEmulatorRunning(host) {
  try {
    const res = await fetch(`http://${host}/`, { signal: AbortSignal.timeout(1500) });
    const text = await res.text();
    return res.status === 200 && text.includes("Ok");
  } catch {
    return false;
  }
}

export function computeTimeout(scenarios, hasIntegration) {
  const scens = (Array.isArray(scenarios) ? scenarios : String(scenarios).split(",")).map((s) => s.trim());
  let total = 0;
  for (const s of scens) total += STAGE_TIMEOUT_MS[s] || 6 * 60e3;
  if (hasIntegration) total += STAGE_TIMEOUT_MS.integration;
  return Math.max(total, 6 * 60e3);
}

export async function runLane() {
  const args = process.argv.slice(2);
  const getOpt = (n, d = "") => {
    const i = args.indexOf(n);
    return i >= 0 ? args[i + 1] : d;
  };

  const host = getOpt("--emulator", "");
  if (!host) {
    console.error("[lane] --emulator <host> is required (e.g. 127.0.0.1:8080)");
    process.exit(1);
  }

  if (!host.startsWith("127.0.0.1:") && !host.startsWith("localhost:")) {
    console.error(`[lane-guard] FAIL: host must start with 127.0.0.1: or localhost: (got: ${host})`);
    process.exit(2);
  }

  const seed = getOpt("--seed", "none");
  const scenarios = getOpt("--scenarios", "routes-all");
  const out = getOpt("--out", "");
  const hasIntegration = args.includes("--integration");
  const hasUx = args.includes("--ux");

  const runInsidePath = path.resolve(__dirname, "run-inside.mjs");
  const isAttach = await isEmulatorRunning(host);
  const timeoutMs = computeTimeout(scenarios, hasIntegration);

  const runStartedMs = Date.now();
  let child;
  if (isAttach) {
    console.log(`[lane] Emulator ${host} is already running -> ATTACH mode`);
    const childArgs = [runInsidePath, "--emulator", host, "--seed", seed, "--scenarios", scenarios];
    if (out) childArgs.push("--out", out);
    if (hasIntegration) childArgs.push("--integration");
    if (hasUx) childArgs.push("--ux");

    child = spawn("node", childArgs, {
      cwd: APP_DIR,
      env: { ...process.env, FIRESTORE_EMULATOR_HOST: host },
      stdio: "inherit",
    });
  } else {
    console.log(`[lane] Starting emulator exec for ${host}...`);
    const normRunInside = runInsidePath.replace(/\\/g, "/");
    const normOut = out ? out.replace(/\\/g, "/") : "";
    const innerCmd = `"node ${normRunInside} --emulator ${host} --seed ${seed} --scenarios ${scenarios}${normOut ? ` --out ${normOut}` : ""}${hasIntegration ? " --integration" : ""}${hasUx ? " --ux" : ""}"`;
    const fbArgs = ["emulators:exec", "--only", "firestore", "--project", "coway-2026"];
    if (seed !== "none") {
      const absSeed = (path.isAbsolute(seed) ? seed : path.resolve(APP_DIR, seed)).replace(/\\/g, "/");
      fbArgs.push("--import", absSeed);
    }
    fbArgs.push(innerCmd);

    child = spawn("firebase", fbArgs, {
      cwd: COWAY_ROOT,
      shell: true,
      stdio: "inherit",
    });
  }

  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    console.error(`[lane] TIMEOUT: Execution exceeded ${timeoutMs}ms. Terminating process tree...`);
    if (child.pid) spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  }, timeoutMs);

  const exitCode = await new Promise((resolve) => {
    child.on("close", (code) => resolve(code ?? 1));
    child.on("error", (err) => {
      console.error(`[lane] Spawn error: ${err.message}`);
      resolve(1);
    });
  });
  clearTimeout(timer);

  if (child.pid) spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });

  const targetPorts = isAttach ? [3002, 3012] : [3002, 3012, 8080];
  const cleaned = await reclaimPorts(targetPorts, 15000);
  if (!cleaned) {
    console.error(`[lane] Failed to reclaim ports [${targetPorts.join(", ")}] within 15s`);
    process.exit(1);
  }

  if (out) {
    let stamped = false;
    if (fs.existsSync(out)) {
      try {
        const stat = fs.statSync(out);
        const data = JSON.parse(fs.readFileSync(out, "utf8"));
        const factsStartedAt = data?.lane?.startedAt;
        if (shouldStamp({ exitCode, fileMtimeMs: stat.mtimeMs, runStartedMs, factsStartedAt })) {
          data.lane = data.lane || {};
          data.lane.commit = currentHead(APP_DIR);
          data.lane.mode = "emulator";
          fs.writeFileSync(out, JSON.stringify(data, null, 2));
          stamped = true;
        }
      } catch (err) {
        console.error(`[lane] facts 갱신 오류: ${err.message}`);
      }
    }
    if (!stamped) {
      console.error("[lane] 결과가 새로 만들어지지 않아 커밋을 기록하지 않음");
      process.exit(1);
    }
  }

  if (timedOut) process.exit(1);
  process.exit(exitCode);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  if (process.argv.includes("--selftest")) {
    if (!STAGE_TIMEOUT_MS["routes-all"] || STAGE_TIMEOUT_MS.integration !== 5 * 60e3) {
      console.error("❌ [lane] selftest failed: STAGE_TIMEOUT_MS invalid");
      process.exit(1);
    }
    const t = computeTimeout("routes-all", true);
    if (t !== (6 + 5) * 60e3) {
      console.error(`❌ [lane] selftest failed: computeTimeout expected 11m, got ${t}`);
      process.exit(1);
    }
    console.log("✅ [lane] selftest passed");
    process.exit(0);
  }

  runLane().catch((err) => {
    console.error(`[lane] Fatal error: ${err.message}`);
    process.exit(1);
  });
}
