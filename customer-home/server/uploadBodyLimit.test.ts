import { describe, it, expect } from "vitest";
import http from "http";
import { createApp } from "./_core/app.js";

describe("FX-ASSET1: 업로드 경로 본문 한도", () => {
  it("업로드 경로는 2MB 통과·6MB 413, 일반 경로는 1.5MB 413 유지", async () => {
    const { app } = createApp();
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const port = (server.address() as { port: number }).port;
    const post = (path: string, mb: number) =>
      fetch(`http://127.0.0.1:${port}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: "A".repeat(Math.round(mb * 1024 * 1024)) }),
      });

    try {
      expect((await post("/api/trpc/adminAssets.upload", 2)).status).not.toBe(413);
      expect((await post("/api/trpc/adminAssets.upload", 6)).status).toBe(413);
      expect((await post("/api/trpc/adminOps.consultationRequests", 1.5)).status).toBe(413);

      const base64Len = Math.ceil(3_500_000 / 3) * 4;
      const b64Res = await fetch(`http://127.0.0.1:${port}/api/trpc/adminAssets.upload`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ base64: "A".repeat(base64Len) }),
      });
      expect(b64Res.status).not.toBe(413);
    } finally {
      server.close();
    }
  });
});
