import { describe, it, expect, beforeAll, afterAll } from "vitest";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import http from "node:http";
import { serveStatic } from "./_core/vite";

describe("serveStatic admin entry route verification", () => {
  let tmpDir: string;
  let server: http.Server;
  let baseUrl: string;

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "serve-test-"));
    fs.writeFileSync(path.join(tmpDir, "index.html"), "<html><body>Customer Index</body></html>");
    fs.writeFileSync(path.join(tmpDir, "ops-f4zbc3ay.html"), "<html><body>Admin Ops</body></html>");

    const app = express();
    serveStatic(app, { staticDirs: [tmpDir] });

    await new Promise<void>((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        const addr = server.address() as any;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("/ops-f4zbc3ay/inbox returns ops-f4zbc3ay.html with noindex, no-store headers", async () => {
    const res = await fetch(`${baseUrl}/ops-f4zbc3ay/inbox`);
    expect(res.status).toBe(200);
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.text();
    expect(body).toContain("Admin Ops");
  });

  it("/ops-f4zbc3ay returns ops-f4zbc3ay.html with noindex, no-store headers", async () => {
    const res = await fetch(`${baseUrl}/ops-f4zbc3ay`);
    expect(res.status).toBe(200);
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.text();
    expect(body).toContain("Admin Ops");
  });

  it("/ returns customer index.html", async () => {
    const res = await fetch(`${baseUrl}/`);
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).toContain("Customer Index");
  });

  it("임시 폴더에 ops HTML 이 없으면 /ops-f4zbc3ay 는 404를 반환한다", async () => {
    const emptyTmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "serve-empty-"));
    let emptyServer: http.Server | undefined;
    try {
      const appEmpty = express();
      serveStatic(appEmpty, { staticDirs: [emptyTmpDir] });
      let port = 0;
      await new Promise<void>((resolve) => {
        emptyServer = appEmpty.listen(0, "127.0.0.1", () => {
          port = (emptyServer!.address() as any).port;
          resolve();
        });
      });

      const res = await fetch(`http://127.0.0.1:${port}/ops-f4zbc3ay`);
      expect(res.status).toBe(404);
    } finally {
      if (emptyServer) {
        await new Promise<void>((resolve) => emptyServer!.close(() => resolve()));
      }
      fs.rmSync(emptyTmpDir, { recursive: true, force: true });
    }
  });
});
