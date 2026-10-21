import path from "node:path";
import crypto from "node:crypto";
import net from "node:net";
import { spawn, spawnSync } from "node:child_process";
import { startPartnersServer } from "../../admin-qa/partnersServer.mjs";
import { assertEmulatorLane } from "../../admin-qa/lane-guard.mjs";
import { pinnedProjectEnv } from "../lib/project.mjs";

export async function getFreePort() {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => {
      const port = s.address().port;
      s.close(() => resolve(port));
    });
  });
}

async function waitForHealth(base, healthToken, maxWaitMs = 60000) {
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    try {
      const res = await fetch(`${base}/api/health`, {
        headers: { "x-health-token": healthToken },
        signal: AbortSignal.timeout(1500),
      });
      if (res.status === 200) return true;
    } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}

export async function startLaneApps({
  customerAppDir = process.cwd(),
  fsProxyHost,
  pgProxyUrl,
  apps = "both",
  healthToken = crypto.randomUUID(),
} = {}) {
  const isWin = process.platform === "win32";
  const pidsToKill = [];
  let customerBase = "";
  let partnersBase = "";
  let partnersStop = null;

  if (apps === "customer" || apps === "both") {
    const customerPort = await getFreePort();
    customerBase = `http://localhost:${customerPort}`;

    const devEnv = {
      ...process.env,
      PORT: String(customerPort),
      MFA_ENFORCE: "false",
      HEALTH_TOKEN: healthToken,
      ...pinnedProjectEnv(),
      FIRESTORE_EMULATOR_HOST: fsProxyHost,
      SUPABASE_DB_URL: pgProxyUrl,
      QA_READ_COUNTER: "1",
      SUPABASE_URL: "",
      SUPABASE_SERVICE_ROLE_KEY: "",
      R2_ACCOUNT_ID: "",
      R2_ACCESS_KEY_ID: "",
      R2_SECRET_ACCESS_KEY: "",
      UPSTASH_REDIS_REST_URL: "",
      UPSTASH_REDIS_REST_TOKEN: "",
      FIREBASE_SERVICE_ACCOUNT_JSON: "",
      GOOGLE_APPLICATION_CREDENTIALS: "",
    };

    const npmCmd = isWin ? "npm.cmd" : "npm";
    const child = spawn(npmCmd, ["run", "dev"], {
      cwd: customerAppDir,
      env: devEnv,
      stdio: ["ignore", "pipe", "pipe"],
      shell: isWin,
    });
    if (child.pid) pidsToKill.push(child.pid);

    const healthy = await waitForHealth(customerBase, healthToken);
    if (!healthy) {
      if (child.pid) spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"]);
      throw new Error(`Customer dev server failed to respond on ${customerBase}/api/health within 60s`);
    }
  }

  if (apps === "partners" || apps === "both") {
    const partnersDir = path.resolve(customerAppDir, "..", "partners-recruiting");
    const partnersPort = await getFreePort();
    const partnersServer = await startPartnersServer({
      appDir: partnersDir,
      emulatorHost: fsProxyHost,
      port: partnersPort,
    });
    partnersBase = partnersServer.base;
    partnersStop = partnersServer.stop;
  }

  if (customerBase) {
    await assertEmulatorLane({
      host: fsProxyHost,
      base: customerBase,
      healthToken,
      throwOnError: true,
    });
  }

  const stop = async () => {
    if (partnersStop) {
      try { partnersStop(); } catch {}
    }
    for (const pid of pidsToKill) {
      try {
        spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"]);
      } catch {}
    }
  };

  return {
    customerBase,
    partnersBase,
    healthToken,
    stop,
  };
}
