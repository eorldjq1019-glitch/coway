import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import net from "node:net";
import crypto from "node:crypto";
import { spawn, spawnSync } from "node:child_process";

export const FORBIDDEN_PORTS = new Set([8080, 3002, 3012, 3021, 4400, 4500, 9150]);

export async function getFreePorts(count = 1) {
  const ports = [];
  const servers = [];
  try {
    while (ports.length < count) {
      const s = net.createServer();
      await new Promise((resolve, reject) => {
        s.listen(0, "127.0.0.1", resolve);
        s.on("error", reject);
      });
      const port = s.address().port;
      servers.push(s);
      if (!FORBIDDEN_PORTS.has(port) && !ports.includes(port)) {
        ports.push(port);
      }
    }
  } finally {
    for (const s of servers) {
      await new Promise((resolve) => s.close(resolve));
    }
  }
  return ports;
}

export async function getFreePort() {
  const [port] = await getFreePorts(1);
  return port;
}

export function buildEmulatorConfig(ports = {}) {
  let p = ports;
  if (Array.isArray(p)) {
    p = { firestorePort: p[0], websocketPort: p[1], hubPort: p[2], loggingPort: p[3] };
  }
  const {
    firestorePort = 50001,
    websocketPort = 50002,
    hubPort = 50003,
    loggingPort = 50004,
  } = p;
  return {
    emulators: {
      firestore: {
        host: "127.0.0.1",
        port: firestorePort,
        websocketPort,
      },
      hub: {
        host: "127.0.0.1",
        port: hubPort,
      },
      logging: {
        port: loggingPort,
      },
      ui: {
        enabled: false,
      },
    },
  };
}

export async function createEmulatorConfig(ports = null) {
  if (!ports) {
    const allocated = await getFreePorts(4);
    return buildEmulatorConfig({
      firestorePort: allocated[0],
      websocketPort: allocated[1],
      hubPort: allocated[2],
      loggingPort: allocated[3],
    });
  }
  return buildEmulatorConfig(ports);
}

function findFirebaseJs() {
  if (process.env.APPDATA) {
    const p = path.join(process.env.APPDATA, "npm", "node_modules", "firebase-tools", "lib", "bin", "firebase.js");
    if (fs.existsSync(p)) return p;
  }
  return null;
}

export async function startFirestoreEmulator({ maxWaitMs = 60000 } = {}) {
  const config = await createEmulatorConfig();
  const port = config.emulators.firestore.port;
  const tmpDir = path.join(os.tmpdir(), "ds-lane-fs-" + crypto.randomUUID());
  fs.mkdirSync(tmpDir, { recursive: true });

  const configPath = path.join(tmpDir, "firebase.json");
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2));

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
    websocketPort: config.emulators.firestore.websocketPort,
    hubPort: config.emulators.hub.port,
    loggingPort: config.emulators.logging.port,
    pid: child.pid,
    stop,
  };
}
