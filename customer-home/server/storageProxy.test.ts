import { describe, it, expect, afterAll, vi } from "vitest";
import express from "express";
import http from "http";
import type { AddressInfo } from "net";
import { registerStorageProxy } from "./_core/storageProxy.js";
import { ENV } from "./_core/env.js";

function rawGet(port: number, requestPath: string): Promise<{ status: number; cacheControl: string | undefined }> {
  return new Promise((resolve, reject) => {
    const req = http.get({ hostname: "127.0.0.1", port, path: requestPath }, (res) => {
      resolve({ status: res.statusCode ?? 0, cacheControl: res.headers["cache-control"] });
    });
    req.on("error", reject);
  });
}

describe("storageProxy", () => {
  let server: http.Server | null = null;

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
      server = null;
    }
  });

  it("forge 미설정 시 평면 이미지 파일명 요청에 대해 404 Not found 및 Cache-Control: no-store 반환", async () => {
    const origUrl = ENV.forgeApiUrl;
    const origKey = ENV.forgeApiKey;
    ENV.forgeApiUrl = "";
    ENV.forgeApiKey = "";

    try {
      const app = express();
      registerStorageProxy(app);

      server = app.listen(0);
      const port = (server.address() as AddressInfo).port;

      const res = await fetch(`http://127.0.0.1:${port}/manus-storage/induction_2d62efc3.png`);
      expect(res.status).toBe(404);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(await res.text()).toBe("Not found");
    } finally {
      ENV.forgeApiUrl = origUrl;
      ENV.forgeApiKey = origKey;
    }
  });

  it("6대 핵심 프록시 규칙 검증 (induction_2d62efc3.png: 307, auditLogs: 403, partners-assets: 403, a/b.png: 403, %2e%2e: 400, x.exe: 403)", async () => {
    const origUrl = ENV.forgeApiUrl;
    const origKey = ENV.forgeApiKey;
    ENV.forgeApiUrl = "https://mock-forge.test";
    ENV.forgeApiKey = "test-key-1234";

    const origFetch = globalThis.fetch;
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input: any, init?: any) => {
      const urlStr = String(input);
      if (urlStr.includes("mock-forge.test")) {
        return new Response(JSON.stringify({ url: "https://r2.coway.test/signed-induction.png" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return origFetch(input, init);
    });

    const app = express();
    registerStorageProxy(app);

    const testServer = app.listen(0);
    const port = (testServer.address() as AddressInfo).port;

    try {
      // 1. induction_2d62efc3.png -> 307
      const res1 = await fetch(`http://127.0.0.1:${port}/manus-storage/induction_2d62efc3.png`, { redirect: "manual" });
      expect(res1.status).toBe(307);
      expect(res1.headers.get("location")).toBe("https://r2.coway.test/signed-induction.png");
      expect(res1.headers.get("cache-control")).toBe("no-store");

      // 2. auditLogs/x.ndjson -> 403
      const res2 = await fetch(`http://127.0.0.1:${port}/manus-storage/auditLogs/x.ndjson`);
      expect(res2.status).toBe(403);
      expect(res2.headers.get("cache-control")).toBe("no-store");

      // 3. partners-assets/hero-slides/a.png -> 403
      const res3 = await fetch(`http://127.0.0.1:${port}/manus-storage/partners-assets/hero-slides/a.png`);
      expect(res3.status).toBe(403);
      expect(res3.headers.get("cache-control")).toBe("no-store");

      // 4. a/b.png -> 403
      const res4 = await fetch(`http://127.0.0.1:${port}/manus-storage/a/b.png`);
      expect(res4.status).toBe(403);
      expect(res4.headers.get("cache-control")).toBe("no-store");

      // 5. %2e%2e/x.png -> 400 (raw HTTP request to avoid client URL pre-normalization)
      const res5 = await rawGet(port, "/manus-storage/%2e%2e/x.png");
      expect(res5.status).toBe(400);
      expect(res5.cacheControl).toBe("no-store");

      // ..%2fsecret.txt -> 400
      const resDotDot = await fetch(`http://127.0.0.1:${port}/manus-storage/..%2fsecret.txt`);
      expect(resDotDot.status).toBe(400);

      // 6. x.exe -> 403
      const res6 = await fetch(`http://127.0.0.1:${port}/manus-storage/x.exe`);
      expect(res6.status).toBe(403);
      expect(res6.headers.get("cache-control")).toBe("no-store");

      // 7. products/purifier/CP-7211N/front.webp -> 307
      const res7 = await fetch(`http://127.0.0.1:${port}/manus-storage/products/purifier/CP-7211N/front.webp`, { redirect: "manual" });
      expect(res7.status).toBe(307);
      expect(res7.headers.get("location")).toBe("https://r2.coway.test/signed-induction.png");
      expect(res7.headers.get("cache-control")).toBe("no-store");

      // 8. products/x/../y.webp -> 400
      const res8 = await rawGet(port, "/manus-storage/products/x/../y.webp");
      expect(res8.status).toBe(400);
      expect(res8.cacheControl).toBe("no-store");

      // 9. a..png -> 307
      const res9 = await fetch(`http://127.0.0.1:${port}/manus-storage/a..png`, { redirect: "manual" });
      expect(res9.status).toBe(307);
      expect(res9.headers.get("location")).toBe("https://r2.coway.test/signed-induction.png");
      expect(res9.headers.get("cache-control")).toBe("no-store");

      // 10. generated/x.png -> 403
      const res10 = await fetch(`http://127.0.0.1:${port}/manus-storage/generated/x.png`);
      expect(res10.status).toBe(403);
      expect(res10.headers.get("cache-control")).toBe("no-store");

      // 11. partner-docs/p1/id_card.png -> 403
      const res11 = await fetch(`http://127.0.0.1:${port}/manus-storage/partner-docs/p1/id_card.png`);
      expect(res11.status).toBe(403);
      expect(res11.headers.get("cache-control")).toBe("no-store");
    } finally {
      fetchSpy.mockRestore();
      ENV.forgeApiUrl = origUrl;
      ENV.forgeApiKey = origKey;
      await new Promise<void>((resolve) => testServer.close(() => resolve()));
    }
  });
});
