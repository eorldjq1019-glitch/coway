import { describe, it, expect } from "vitest";
import http from "http";
import { createApp } from "./_core/app.js";

describe("C3: partners-recruiting CSP Report and Body Limit", () => {
  const app = createApp();

  it("returns 204 for valid csp-report payload", async () => {
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const port = (server.address() as any).port;

    try {
      const payload = {
        "csp-report": {
          "document-uri": "https://partners.coway.com/",
          "violated-directive": "font-src 'self' data:",
          "blocked-uri": "https://fonts.gstatic.com/s/plusjakartasans/v8/something.woff2",
        },
      };

      const res = await fetch(`http://127.0.0.1:${port}/api/csp-report`, {
        method: "POST",
        headers: { "Content-Type": "application/csp-report" },
        body: JSON.stringify(payload),
      });

      expect(res.status).toBe(204);
    } finally {
      server.close();
    }
  });

  it("returns 413 when csp-report payload exceeds 16KB (e.g. 100KB)", async () => {
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const port = (server.address() as any).port;

    try {
      const largePayload = {
        "csp-report": {
          junk: "X".repeat(100 * 1024),
        },
      };

      const res = await fetch(`http://127.0.0.1:${port}/api/csp-report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(largePayload),
      });

      expect(res.status).toBe(413);
      const json = (await res.json()) as any;
      expect(json.error).toBe("PAYLOAD_TOO_LARGE");
    } finally {
      server.close();
    }
  });
});