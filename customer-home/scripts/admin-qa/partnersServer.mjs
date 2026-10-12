import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

export function buildPartnersEnv(baseEnv = {}, { emulatorHost, port }) {
  if (!emulatorHost || typeof emulatorHost !== "string" || emulatorHost.trim() === "") {
    throw new Error("에뮬레이터 없이 파트너스 서버 금지");
  }

  const env = { ...baseEnv };
  env.NODE_ENV = "development";
  env.PORT = String(port);
  env.FIRESTORE_EMULATOR_HOST = emulatorHost.trim();
  env.FIREBASE_PROJECT_ID = "coway-2026";
  env.GCLOUD_PROJECT = "coway-2026";
  env.FIREBASE_SERVICE_ACCOUNT_JSON = "";
  env.GOOGLE_APPLICATION_CREDENTIALS = "";

  return env;
}

export async function startPartnersServer({ appDir, emulatorHost, port = 3021 }) {
  const env = buildPartnersEnv(process.env, { emulatorHost, port });

  const tsxCli = path.join(appDir, "node_modules", "tsx", "dist", "cli.mjs");
  let child;
  if (fs.existsSync(tsxCli)) {
    child = spawn(process.execPath, [tsxCli, "server/_core/index.ts"], {
      cwd: appDir,
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
  } else {
    const isWin = process.platform === "win32";
    const npxCmd = isWin ? "npx.cmd" : "npx";
    child = spawn(npxCmd, ["tsx", "server/_core/index.ts"], {
      cwd: appDir,
      env,
      stdio: ["ignore", "pipe", "pipe"],
      shell: isWin,
    });
  }

  let capturedPort = port;
  child.stdout?.on("data", (chunk) => {
    const text = chunk.toString();
    const match = text.match(/localhost:(\d+)/);
    if (match && match[1]) {
      capturedPort = parseInt(match[1], 10);
    }
  });

  const stop = () => {
    if (child && child.pid) {
      try {
        spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
      } catch {}
    }
  };

  const startMs = Date.now();
  const maxWaitMs = 90000;
  let ready = false;

  while (Date.now() - startMs < maxWaitMs) {
    if (child.exitCode !== null) {
      throw new Error(`파트너스 서버 비정상 조기 종료 (exit code: ${child.exitCode})`);
    }

    try {
      const res = await fetch(`http://localhost:${capturedPort}/`, {
        signal: AbortSignal.timeout(1500),
      });
      if (res.status === 200) {
        ready = true;
        break;
      }
    } catch {}

    await new Promise((r) => setTimeout(r, 1000));
  }

  if (!ready) {
    stop();
    throw new Error(`파트너스 서버 기동 대기 시간(90초) 초과: http://localhost:${capturedPort}/`);
  }

  return {
    base: `http://localhost:${capturedPort}`,
    stop,
  };
}
