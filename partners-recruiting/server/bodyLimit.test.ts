import { describe, it, expect } from "vitest";
import http from "http";
import app from "../api/index.js";

describe("M34c: partners-recruiting bodyLimit.test.ts", () => {
  it("allows 500KB payload and rejects 2MB payload with 413 Payload Too Large", async () => {
    app.post("/test-body-limit", (req, res) => {
      res.json({ ok: true, size: req.body?.data?.length ?? 0 });
    });
    const stack = (app as any)._router.stack;
    const layer = stack.pop();
    const idx = stack.findIndex((l: any) => l.name === "partnersApiNotFoundHandler");
    expect(idx).toBeGreaterThan(-1);
    stack.splice(idx, 0, layer);

    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const port = (server.address() as any).port;

    try {
      // 1. 500KB payload (passes)
      const smallData = "A".repeat(500 * 1024);
      const resSmall = await fetch(`http://127.0.0.1:${port}/test-body-limit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: smallData }),
      });
      expect(resSmall.status).toBe(200);
      const jsonSmall = (await resSmall.json()) as any;
      expect(jsonSmall.ok).toBe(true);

      // 2. 2MB payload (rejected with 413)
      const largeData = "B".repeat(2000 * 1024);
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
