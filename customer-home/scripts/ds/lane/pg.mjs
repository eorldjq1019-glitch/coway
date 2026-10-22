import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import net from "node:net";
import crypto from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import pg from "pg";

export async function getFreePort() {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => {
      const port = s.address().port;
      s.close(() => resolve(port));
    });
  });
}

function findNativeDir(appDir) {
  const winDir = path.join(appDir, "node_modules", "@embedded-postgres", "windows-x64", "native");
  if (fs.existsSync(winDir)) return winDir;
  const parentWinDir = path.resolve(appDir, "..", "node_modules", "@embedded-postgres", "windows-x64", "native");
  if (fs.existsSync(parentWinDir)) return parentWinDir;
  throw new Error("Could not find @embedded-postgres native directory");
}

export async function startEmbeddedPg({ appDir = process.cwd(), keep = false } = {}) {
  const nativeTarget = findNativeDir(appDir);
  const binJunction = path.join(os.tmpdir(), "ds-pg-bin-" + crypto.randomUUID());
  fs.symlinkSync(nativeTarget, binJunction, "junction");

  const dataDir = path.join(os.tmpdir(), "ds-pg-data-" + crypto.randomUUID());
  const password = crypto.randomBytes(16).toString("hex");
  const pwFile = path.join(os.tmpdir(), "ds-pg-pw-" + crypto.randomUUID());
  fs.writeFileSync(pwFile, password + "\n");

  const initdbExe = path.join(binJunction, "bin", "initdb.exe");
  const initRes = spawnSync(initdbExe, [
    "--pgdata=" + dataDir,
    "--auth=password",
    "--username=postgres",
    "--pwfile=" + pwFile,
    "--encoding=UTF8",
    "--locale=C",
    "--lc-messages=C",
  ]);
  fs.rmSync(pwFile, { force: true });
  if (initRes.status !== 0) {
    fs.rmSync(binJunction, { recursive: true, force: true });
    throw new Error(`initdb failed: ${initRes.stderr?.toString() || initRes.stdout?.toString()}`);
  }

  const port = await getFreePort();
  const postgresExe = path.join(binJunction, "bin", "postgres.exe");
  const child = spawn(postgresExe, [
    "-D", dataDir,
    "-p", String(port),
    "-h", "127.0.0.1",
  ], { stdio: ["ignore", "pipe", "pipe"] });

  let ready = false;
  for (let i = 0; i < 50; i++) {
    await new Promise((r) => setTimeout(r, 150));
    try {
      const sock = net.createConnection({ host: "127.0.0.1", port });
      await new Promise((resolve, reject) => {
        sock.on("connect", () => { sock.destroy(); resolve(); });
        sock.on("error", reject);
      });
      ready = true;
      break;
    } catch {}
  }

  if (!ready) {
    if (child.pid) spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"]);
    fs.rmSync(binJunction, { recursive: true, force: true });
    if (!keep) fs.rmSync(dataDir, { recursive: true, force: true });
    throw new Error(`Postgres failed to listen on 127.0.0.1:${port}`);
  }

  // 포트가 열려도 PG 는 잠깐 '기동 중'(57P03 cannot_connect_now)으로 접속을 거절한다 — 그 코드일 때만 15초까지 다시 붙는다.
  let defaultClient;
  for (let i = 0; ; i++) {
    defaultClient = new pg.Client({ host: "127.0.0.1", port, user: "postgres", password, database: "postgres" });
    try {
      await defaultClient.connect();
      break;
    } catch (err) {
      await defaultClient.end().catch(() => {});
      if (err?.code !== "57P03" || i >= 100) throw err;
      await new Promise((r) => setTimeout(r, 150));
    }
  }
  await defaultClient.query("CREATE DATABASE ds_lane");
  await defaultClient.end();

  const metaSqlPath = path.join(appDir, "server", "_core", "db", "meta.sql");
  if (fs.existsSync(metaSqlPath)) {
    const metaSql = fs.readFileSync(metaSqlPath, "utf8");
    const dsClient = new pg.Client({
      host: "127.0.0.1",
      port,
      user: "postgres",
      password,
      database: "ds_lane",
    });
    await dsClient.connect();
    await dsClient.query(metaSql);
    await dsClient.end();
  }

  const directUrl = `postgresql://postgres:${password}@127.0.0.1:${port}/ds_lane`;

  const stop = async () => {
    if (child && child.pid) {
      try {
        spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"]);
      } catch {}
    }
    try {
      fs.rmSync(binJunction, { recursive: true, force: true });
    } catch {}
    if (!keep) {
      try {
        fs.rmSync(dataDir, { recursive: true, force: true });
      } catch {}
    }
  };

  return {
    directUrl,
    port,
    host: "127.0.0.1",
    user: "postgres",
    password,
    database: "ds_lane",
    pid: child.pid,
    stop,
  };
}
