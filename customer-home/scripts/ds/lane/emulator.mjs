import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import net from "node:net";
import crypto from "node:crypto";
import { spawn, spawnSync } from "node:child_process";

export async function getFreePort() {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => {
      const port = s.address().port;
      s.close(() => resolve(port));
    });
  });
}

function findFirebaseJs() {
  if (process.env.APPDATA) {
    const p = path.join(process.env.APPDATA, "npm", "node_modules", "firebase-tools", "lib", "bin", "firebase.js");
    if (fs.existsSync(p)) return p;
  }
  return null;
}

export async function startFirestoreEmulator({ maxWaitMs = 60000 } = {}) {
  const port = await getFreePort();
  const tmpDir = path.join(os.tmpdir(), "ds-lane-fs-" + crypto.randomUUID());
  fs.mkdirSync(tmpDir, { recursive: true });

  const configPath = path.join(tmpDir, "firebase.json");
  fs.writeFileSync(
    configPath,
    JSON.stringify({
      emulators: {
        firestore: {
          host: "127.0.0.1",
          port,
        },
        ui: {
          enabled: false,
        },
      },
    }, null, 2)
  );

  const emuArgs = [
    "emulators:start",
    "--only",
    "firestore",
    "--project",
    "coway-2026",
    "--config",
    configPath,
  ];

  const firebaseJs = findFirebaseJs();
  const isWin = process.platform === "win32";
  let child;

  if (firebaseJs) {
    child = spawn(process.execPath, [firebaseJs, ...emuArgs], {
      cwd: tmpDir,
      stdio: ["ignore", "pipe", "pipe"],
    });
  } else {
    const cmd = isWin ? "firebase.cmd" : "firebase";
    child = spawn(cmd, emuArgs, {
      cwd: tmpDir,
      shell: isWin,
      stdio: ["ignore", "pipe", "pipe"],
    });
  }

  const host = `127.0.0.1:${port}`;
  const startMs = Date.now();
  let ready = false;

  while (Date.now() - startMs < maxWaitMs) {
    if (child.exitCode !== null) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
      throw new Error(`Firestore 에뮬레이터 조기 종료 (exit code: ${child.exitCode})`);
    }

    try {
      const res = await fetch(`http://${host}/`, { signal: AbortSignal.timeout(1000) });
      const text = await res.text();
      if (res.status === 200 && text.includes("Ok")) {
        ready = true;
        break;
      }
    } catch {}

    await new Promise((r) => setTimeout(r, 500));
  }

  if (!ready) {
    if (child.pid) spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"]);
    fs.rmSync(tmpDir, { recursive: true, force: true });
    throw new Error(`Firestore 에뮬레이터 기동 시간(${maxWaitMs / 1000}초) 초과: http://${host}/`);
  }

  const stop = async () => {
    if (child && child.pid) {
      try {
        spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"]);
      } catch {}
    }
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {}
  };

  return {
    host,
    port,
    pid: child.pid,
    stop,
  };
}
