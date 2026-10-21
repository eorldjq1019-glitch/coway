import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { assertLaneEnv } from "./env.mjs";
import { createFaultProxy } from "./fault-proxy.mjs";
import { createControlServer } from "./ctl.mjs";
import { startFirestoreEmulator } from "./emulator.mjs";
import { startEmbeddedPg } from "./pg.mjs";
import { startLaneApps } from "./apps.mjs";

function defaultFindTests(dir) {
  const testsDir = path.join(dir, "scripts", "ds", "lane-tests");
  if (!fs.existsSync(testsDir)) return [];
  return fs.readdirSync(testsDir).filter((f) => f.endsWith(".lane.mjs"));
}

export async function executeLane(opts = {}) {
  const {
    appDir = process.cwd(),
    env = process.env,
    filter = "",
    keep = false,
    apps = "both",
    findTestFiles = defaultFindTests,
    startEmulator = startFirestoreEmulator,
    startPg = startEmbeddedPg,
    startProxies,
    startCtl,
    startApps = startLaneApps,
    spawnVitest,
    log = console.log,
  } = opts;

  assertLaneEnv(env, { throwOnError: true });

  const testFiles = findTestFiles(appDir);
  if (!testFiles || testFiles.length === 0) {
    log("[lane:ds] FAIL: 빈 레인 (시험 파일 0개)");
    return { exitCode: 1 };
  }

  const cleanups = [];
  try {
    const emu = await startEmulator();
    cleanups.push(emu.stop);

    const pg = await startPg({ appDir, keep });
    cleanups.push(pg.stop);

    let fsProxy, pgProxy;
    if (startProxies) {
      const p = await startProxies();
      fsProxy = p.fsProxy;
      pgProxy = p.pgProxy;
      if (fsProxy.close) cleanups.push(() => fsProxy.close());
      if (pgProxy.close) cleanups.push(() => pgProxy.close());
    } else {
      fsProxy = await createFaultProxy({ targetPort: emu.port, initialMode: "pass" });
      cleanups.push(() => fsProxy.close());
      pgProxy = await createFaultProxy({ targetPort: pg.port, initialMode: "pass" });
      cleanups.push(() => pgProxy.close());
    }

    const token = crypto.randomUUID();
    let ctl;
    if (startCtl) {
      ctl = await startCtl();
      if (ctl.close) cleanups.push(() => ctl.close());
    } else {
      ctl = await createControlServer({ fsProxy, pgProxy, token });
      cleanups.push(() => ctl.close());
    }

    const fsProxyHost = `127.0.0.1:${fsProxy.port}`;
    const pgProxyUrl = pg.directUrl ? pg.directUrl.replace(`:${pg.port}/`, `:${pgProxy.port}/`) : `postgresql://127.0.0.1:${pgProxy.port}/ds_lane`;

    const appsRes = await startApps({
      customerAppDir: appDir,
      fsProxyHost,
      pgProxyUrl,
      apps,
    });
    if (appsRes.stop) cleanups.push(appsRes.stop);

    const testEnv = {
      ...process.env,
      DS_LANE_FS_PROXY: fsProxyHost,
      DS_LANE_FS_DIRECT: emu.host,
      DS_LANE_PG_PROXY_URL: pgProxyUrl,
      DS_LANE_PG_DIRECT_URL: pg.directUrl,
      DS_LANE_CTL: ctl.url,
      DS_LANE_TOKEN: token,
      DS_LANE_CUSTOMER_BASE: appsRes.customerBase || "",
      DS_LANE_PARTNERS_BASE: appsRes.partnersBase || "",
      DS_LANE_HEALTH_TOKEN: appsRes.healthToken || "",
    };

    if (spawnVitest) {
      const vRes = await spawnVitest({ env: testEnv, filter });
      return { exitCode: vRes.exitCode };
    }

    const isWin = process.platform === "win32";
    const npxCmd = isWin ? "npx.cmd" : "npx";
    const args = ["vitest", "run", "--config", "vitest.ds.config.ts"];
    if (filter) args.push("-t", filter);

    const vitestChild = spawn(npxCmd, args, {
      cwd: appDir,
      env: testEnv,
      stdio: "inherit",
      shell: isWin,
    });

    const exitCode = await new Promise((resolve) => {
      vitestChild.on("close", (code) => resolve(code ?? 1));
      vitestChild.on("error", () => resolve(1));
    });

    return { exitCode };
  } catch (err) {
    log(`[lane:ds] Error: ${err.message}`);
    return { exitCode: 1, error: err };
  } finally {
    while (cleanups.length > 0) {
      const cleanupFn = cleanups.pop();
      try { await cleanupFn(); } catch {}
    }
  }
}
