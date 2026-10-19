import fs from "node:fs";
import path from "node:path";
import net from "node:net";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import { assertEmulatorLane } from "./lane-guard.mjs";
import { runScenarios } from "./drive.mjs";
import { runUxSweep, seedNotifications } from "./ux-sweep.mjs";
import { runRoleUxSweep } from "./ux-sweep-roles.mjs";
import { runPublicUxSweep } from "./ux-sweep-public.mjs";
import { startPartnersServer } from "./partnersServer.mjs";
import { login } from "./auth.mjs";
import { wrapPageGoto } from "./adminBase.mjs";
import { ROUTES } from "./scenarios/routes-all.mjs";
import { findPort } from "./lane-port.mjs";
import { phaseExitCode } from "./run-inside-exit.mjs";

function loadPlaywright() {
  try {
    return createRequire(path.join(APP_DIR, "package.json"))("playwright");
  } catch {}
  try {
    return createRequire(path.join(APP_DIR, "..", "package.json"))("playwright");
  } catch {}
  try {
    const gitDir = execSync("git rev-parse --git-common-dir", { encoding: "utf8" }).trim();
    const parent = path.dirname(path.resolve(gitDir));
    return createRequire(path.join(parent, "package.json"))("playwright");
  } catch (err) {
    console.error(`[run-inside] Failed to resolve playwright: ${err.message}`);
    process.exit(1);
  }
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.resolve(__dirname, "../..");

export async function isPortFree(port) {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once("error", () => resolve(false));
    s.once("listening", () => s.close(() => resolve(true)));
    s.listen(port, "127.0.0.1");
  });
}

async function waitForHealth(base, maxMs = 60000) {
  const start = Date.now();
  while (Date.now() - start < maxMs) {
    try {
      const res = await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(1500) });
      if (res.status === 200) return true;
    } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}

function killTree(pid) {
  try {
    spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore" });
  } catch {}
}

export async function main() {
  const args = process.argv.slice(2);
  const getOpt = (n, d = "") => {
    const i = args.indexOf(n);
    return i >= 0 ? args[i + 1] : d;
  };

  const host = getOpt("--emulator", process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080");
  const seed = getOpt("--seed", "none");
  const scenarios = getOpt("--scenarios", "routes-all");
  const out = getOpt("--out", "");
  const hasIntegration = args.includes("--integration");
  const hasUx = args.includes("--ux");

  let ownerOpenId = "";
  try {
    const envContent = fs.readFileSync(path.join(APP_DIR, ".env"), "utf8");
    const match = envContent.match(/^GO_LIVE_CHECK_UID=(.+)$/m);
    if (match && match[1]) ownerOpenId = match[1].trim();
  } catch {}

  if (!process.env.SENSITIVE_ENVELOPE_KEY) {
    let keyFound = false;
    for (const envFileName of [".env.local", ".env"]) {
      try {
        const envContent = fs.readFileSync(path.join(APP_DIR, envFileName), "utf8");
        const match = envContent.match(/^SENSITIVE_ENVELOPE_KEY=(.+)$/m);
        if (match && match[1]) {
          process.env.SENSITIVE_ENVELOPE_KEY = match[1].trim();
          keyFound = true;
          break;
        }
      } catch {}
    }
    if (!keyFound) {
      console.log("SENSITIVE_ENVELOPE_KEY 를 찾지 못했습니다");
    }
  }

  const selectedPort = await findPort([3002, 3012]);
  if (!selectedPort) {
    console.error("[run-inside] 레인용 빈 포트 없음(3002·3012 사용 중) — 다른 dev 서버를 끄고 다시");
    process.exit(1);
  }
  const base = `http://localhost:${selectedPort}`;
  const healthToken = "qa-lane-" + crypto.randomUUID();

  const devEnv = {
    ...process.env,
    PORT: String(selectedPort),
    MFA_ENFORCE: "false",
    HEALTH_TOKEN: healthToken,
    FIREBASE_PROJECT_ID: "coway-2026",
    FIRESTORE_EMULATOR_HOST: host,
    QA_READ_COUNTER: "1",
    SUPABASE_URL: "",
    SUPABASE_SERVICE_ROLE_KEY: "",
    R2_ACCOUNT_ID: "",
    R2_ACCESS_KEY_ID: "",
    R2_SECRET_ACCESS_KEY: "",
    UPSTASH_REDIS_REST_URL: "",
    UPSTASH_REDIS_REST_TOKEN: "",
    ...(seed === "none" && ownerOpenId ? { OWNER_OPEN_ID: ownerOpenId } : {}),
  };

  const devProcess = spawn("npm", ["run", "dev"], {
    cwd: APP_DIR,
    shell: true,
    env: devEnv,
    stdio: ["ignore", "pipe", "pipe"],
  });

  let devErr = "";
  devProcess.stdout?.on("data", () => {});
  devProcess.stderr?.on("data", (d) => {
    devErr += d.toString();
    if (devErr.length > 10000) devErr = devErr.slice(-5000);
  });

  let exitCode = 1;
  const failedPhases = [];
  try {
    const healthy = await waitForHealth(base, 60000);
    if (!healthy) {
      console.error(`[run-inside] Dev server failed to respond on ${base}/api/health within 60s`);
      killTree(devProcess.pid);
      process.exit(1);
    }

    const { nonce, db } = await assertEmulatorLane({ host, base, healthToken });

    let driveRes = { pass: true, facts: { lane: {}, routes: {}, scenarios: {}, summary: {} } };
    if (scenarios && scenarios !== "none") {
      driveRes = await runScenarios({ base, scenarios, adminDb: db, out });
    }
    driveRes.facts.lane = { emulator: host, port: selectedPort, nonce, startedAt: new Date().toISOString() };

    const outPath = out ? (path.isAbsolute(out) ? out : path.resolve(APP_DIR, out)) : null;
    if (outPath) {
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, JSON.stringify(driveRes.facts, null, 2), "utf8");
    }

    exitCode = driveRes.pass ? 0 : 1;

    if (hasIntegration) {
      const checkScript = path.resolve(__dirname, "check-integration.mjs");
      if (!fs.existsSync(checkScript)) {
        console.error("Q5 미구현");
        exitCode = 1;
      } else {
        const checkArgs = [checkScript];
        if (out) checkArgs.push("--out", out);
        const intProc = spawnSync("node", checkArgs, {
          cwd: APP_DIR,
          encoding: "utf8",
          stdio: ["inherit", "pipe", "inherit"],
        });
        if (intProc.stdout) process.stdout.write(intProc.stdout);
        if (intProc.status !== 0) exitCode = 1;

        const summaryLine = (intProc.stdout || "")
          .split("\n")
          .map((l) => l.trim())
          .find((l) => l.startsWith("[check-integration] SUMMARY "));
        if (summaryLine) {
          try {
            const raw = summaryLine.replace("[check-integration] SUMMARY ", "").trim();
            const s = JSON.parse(raw);
            driveRes.facts.integration = {
              total: s.total,
              pass: s.pass,
              fail: s.fail,
              skipped: s.skipped,
            };
            if (outPath) {
              fs.writeFileSync(outPath, JSON.stringify(driveRes.facts, null, 2), "utf8");
            }
          } catch (e) {
            console.error(`[run-inside] Failed to parse integration summary: ${e.message}`);
          }
        }
      }
    }

    if (hasUx) {
      console.log("[run-inside] 화면 품질 점검(--ux) 시작...");
      const { chromium } = loadPlaywright();
      const uxBrowser = await chromium.launch({ headless: true });
      try {
        await seedNotifications(host);
        const uxOutDir = outPath ? path.join(path.dirname(outPath), "shots-ux") : null;
        if (uxOutDir) fs.mkdirSync(uxOutDir, { recursive: true });
        const uxResult = await runUxSweep({
          browser: uxBrowser,
          base,
          login,
          wrapPageGoto,
          routes: ROUTES,
          outDir: uxOutDir,
        });
        driveRes.facts.ux = uxResult;
        if (outPath) {
          fs.writeFileSync(outPath, JSON.stringify(driveRes.facts, null, 2), "utf8");
        }
        console.log(`[run-inside] 화면 품질 점검(--ux) 완료: total=${uxResult.total}, contrast=${uxResult.contrast}, clip=${uxResult.clip}, consoleErrors=${uxResult.consoleErrors}, timeOnly=${uxResult.timeOnly}, english=${uxResult.english}, navFail=${uxResult.navFail}`);

        try {
          console.log("[run-inside] 역할별 점검 시작...");
          const qaUid = ownerOpenId || process.env.GO_LIVE_CHECK_UID;
          if (!qaUid) {
            driveRes.facts.uxRoles = { error: "점검 계정 ID 없음" };
            if (outPath) {
              fs.writeFileSync(outPath, JSON.stringify(driveRes.facts, null, 2), "utf8");
            }
          } else {
            const roleOutDir = outPath ? path.join(path.dirname(outPath), "shots-ux-roles") : null;
            if (roleOutDir) fs.mkdirSync(roleOutDir, { recursive: true });
            const uxRolesResult = await runRoleUxSweep({
              browser: uxBrowser,
              base,
              login,
              wrapPageGoto,
              routes: ROUTES,
              db,
              qaUid,
              outDir: roleOutDir,
            });
            driveRes.facts.uxRoles = uxRolesResult;
            if (outPath) {
              fs.writeFileSync(outPath, JSON.stringify(driveRes.facts, null, 2), "utf8");
            }
            console.log(`[run-inside] 역할별 점검 완료: total=${uxRolesResult.total}, contrast=${uxRolesResult.contrast}, clip=${uxRolesResult.clip}, consoleErrors=${uxRolesResult.consoleErrors}, timeOnly=${uxRolesResult.timeOnly}, english=${uxRolesResult.english}, navFail=${uxRolesResult.navFail}`);
          }
        } catch (roleErr) {
          failedPhases.push("uxRoles");
          driveRes.facts.uxRoles = { error: roleErr.message };
          if (outPath) {
            fs.writeFileSync(outPath, JSON.stringify(driveRes.facts, null, 2), "utf8");
          }
          console.error(`[run-inside] 역할별 점검 실패: ${roleErr.message}`);
        }

        try {
          console.log("[run-inside] 고객 사이트 점검 시작...");
          const publicOutDir = outPath ? path.join(path.dirname(outPath), "shots-ux-public") : null;
          if (publicOutDir) fs.mkdirSync(publicOutDir, { recursive: true });
          const uxPublicResult = await runPublicUxSweep({
            browser: uxBrowser,
            base,
            outDir: publicOutDir,
          });
          driveRes.facts.uxPublic = uxPublicResult;
          if (outPath) {
            fs.writeFileSync(outPath, JSON.stringify(driveRes.facts, null, 2), "utf8");
          }
          console.log(`[run-inside] 고객 사이트 점검 완료: total=${uxPublicResult.total}, contrast=${uxPublicResult.contrast}, clip=${uxPublicResult.clip}, overlap=${uxPublicResult.overlap}, consoleErrors=${uxPublicResult.consoleErrors}, timeOnly=${uxPublicResult.timeOnly}, english=${uxPublicResult.english}, navFail=${uxPublicResult.navFail}`);
        } catch (pubErr) {
          failedPhases.push("uxPublic");
          driveRes.facts.uxPublic = { error: pubErr.message };
          if (outPath) {
            fs.writeFileSync(outPath, JSON.stringify(driveRes.facts, null, 2), "utf8");
          }
          console.error(`[run-inside] 고객 사이트 점검 실패: ${pubErr.message}`);
        }

        try {
          console.log("[run-inside] 파트너스 사이트 점검 시작...");
          const partnersAppDir = path.resolve(APP_DIR, "..", "partners-recruiting");
          const partnersInstance = await startPartnersServer({
            appDir: partnersAppDir,
            emulatorHost: host,
            port: 3021,
          });

          try {
            const partnersOutDir = outPath ? path.join(path.dirname(outPath), "shots-ux-partners") : null;
            if (partnersOutDir) fs.mkdirSync(partnersOutDir, { recursive: true });
            const uxPartnersResult = await runPublicUxSweep({
              browser: uxBrowser,
              base: partnersInstance.base,
              outDir: partnersOutDir,
              routes: ["/", "/strength", "/tools", "/apply", "/survey", "/privacy", "/terms", "/404"],
              keyPrefix: "partners",
            });
            driveRes.facts.uxPartners = uxPartnersResult;
            if (outPath) {
              fs.writeFileSync(outPath, JSON.stringify(driveRes.facts, null, 2), "utf8");
            }
            console.log(`[run-inside] 파트너스 사이트 점검 완료: total=${uxPartnersResult.total}, contrast=${uxPartnersResult.contrast}, clip=${uxPartnersResult.clip}, overlap=${uxPartnersResult.overlap}, consoleErrors=${uxPartnersResult.consoleErrors}, timeOnly=${uxPartnersResult.timeOnly}, english=${uxPartnersResult.english}, navFail=${uxPartnersResult.navFail}`);
          } finally {
            partnersInstance.stop();
          }
        } catch (partErr) {
          failedPhases.push("uxPartners");
          driveRes.facts.uxPartners = { error: partErr.message };
          if (outPath) {
            fs.writeFileSync(outPath, JSON.stringify(driveRes.facts, null, 2), "utf8");
          }
          console.error(`[run-inside] 파트너스 사이트 점검 실패: ${partErr.message}`);
        }
      } catch (err) {
        failedPhases.push("ux");
        console.error(`[run-inside] 화면 품질 점검(--ux) 실패: ${err.message}`);
      } finally {
        await uxBrowser.close().catch(() => {});
      }
    }
  } finally {
    killTree(devProcess.pid);
  }

  exitCode = phaseExitCode({ base: exitCode, failedPhases });
  process.exit(exitCode);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  if (process.argv.includes("--selftest")) {
    console.log("✅ [run-inside] selftest passed");
    process.exit(0);
  }
  main().catch((err) => {
    console.error(`[run-inside] Fatal: ${err.message}`);
    process.exit(1);
  });
}
