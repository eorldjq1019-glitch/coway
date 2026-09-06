import { describe, it, expect, afterAll } from "vitest";
import express from "express";
import http from "http";
import type { AddressInfo } from "net";
import { registerStorageProxy } from "./_core/storageProxy.js";
import { ENV } from "./_core/env.js";

describe("storageProxy", () => {
  let server: http.Server | null = null;

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
      server = null;
    }
  });

  it("forge 미설정 시 GET /manus-storage/* 요청에 대해 404 Not found 및 Cache-Control: no-store 반환", async () => {
    // Ensure forge is not configured
    const origUrl = ENV.forgeApiUrl;
    const origKey = ENV.forgeApiKey;
    ENV.forgeApiUrl = "";
    ENV.forgeApiKey = "";

    try {
      const app = express();
      registerStorageProxy(app);

      server = app.listen(0);
      const port = (server.address() as AddressInfo).port;

      const res = await fetch(
        `http://127.0.0.1:${port}/manus-storage/nonexistent-asset.png`
      );

      expect(res.status).toBe(404);
      expect(res.headers.get("cache-control")).toBe("no-store");
      const text = await res.text();
      expect(text).toBe("Not found");
    } finally {
      ENV.forgeApiUrl = origUrl;
      ENV.forgeApiKey = origKey;
    }
  });

  it("상위 경로 순회(..) 공격 차단 (400 Bad Request)", async () => {
    const app = express();
    registerStorageProxy(app);

    const testServer = app.listen(0);
    const port = (testServer.address() as AddressInfo).port;

    try {
      const res = await fetch(`http://127.0.0.1:${port}/manus-storage/..%2fsecret.txt`);
      expect(res.status).toBe(400);
    } finally {
      await new Promise<void>((resolve) => testServer.close(() => resolve()));
    }
  });
});
