import { describe, it, expect } from "vitest";
import http from "http";
import { createApp } from "./_core/app.js";

describe("M30: HTTP 본문 한도 검증 (bodyLimit.test.ts)", () => {
  it("500KB 요청은 정상 통과하고, 1.5MB 요청은 413 Payload Too Large로 차단되어야 한다", async () => {
    const { app } = createApp();
    app.post("/test-body-limit", (req, res) => {
      res.json({ ok: true, size: req.body?.data?.length ?? 0 });
    });
    const stack = (app as any)._router.stack;
    const layer = stack.pop();
    const idx = stack.findIndex((l: any) => l.name === "apiNotFoundHandler");
    expect(idx).toBeGreaterThan(-1);
    stack.splice(idx, 0, layer);

    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const port = (server.address() as any).port;

    try {
      // 1. 500KB 요청 전송 (정상 통과)
      const smallData = "A".repeat(500 * 1024);
      const resSmall = await fetch(`http://127.0.0.1:${port}/test-body-limit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: smallData }),
      });
      expect(resSmall.status).toBe(200);
      const jsonSmall = (await resSmall.json()) as any;
      expect(jsonSmall.ok).toBe(true);

      // 2. 1.5MB 요청 전송 (413 차단)
      const largeData = "B".repeat(1500 * 1024);
      const resLarge = await fetch(`http://127.0.0.1:${port}/test-body-limit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: largeData }),
      });
      expect(resLarge.status).toBe(413);
      const jsonLarge = (await resLarge.json()) as any;
      expect(jsonLarge.error).toBe("PAYLOAD_TOO_LARGE");
    } finally {
      server.close();
    }
  });
});
