import { describe, it, expect, vi } from "vitest";
import http from "http";
import app from "../api/index.js";

describe("PR server/cspLogMask.test.ts — CSP 로그 console.warn 토큰 마스킹", () => {
  it("CSP 보고서의 document-uri 및 blocked-uri 내 토큰이 console.warn에 평문으로 남지 않는다", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const port = (server.address() as any).port;

    const rawDocToken = ["sec-doc", "token-12345"].join("-");
    const rawBlockedToken = ["sec-blocked", "token-67890"].join("-");
    const rawQueryToken = ["sec-query", "token-abc"].join("-");

    try {
      const payload = {
        "csp-report": {
          "document-uri": `https://partners.coway.com/my-consultation/${rawDocToken}?token=${rawQueryToken}`,
          "violated-directive": "script-src 'self'",
          "blocked-uri": `https://partners.coway.com/en/partner/p/${rawBlockedToken}`,
        },
      };

      const res = await fetch(`http://127.0.0.1:${port}/api/csp-report`, {
        method: "POST",
        headers: { "Content-Type": "application/csp-report" },
        body: JSON.stringify(payload),
      });

      expect(res.status).toBe(204);
      expect(warnSpy).toHaveBeenCalled();

      const warnCalls = warnSpy.mock.calls.map((c) => c.join(" ")).join("\n");
      // 원 토큰 부재 단언
      expect(warnCalls).not.toContain(rawDocToken);
      expect(warnCalls).not.toContain(rawBlockedToken);
      expect(warnCalls).not.toContain(rawQueryToken);

      // 마스킹 단언
      expect(warnCalls).toContain(
        "document-uri=https://partners.coway.com/my-consultation/:token?token=:token"
      );
      expect(warnCalls).toContain(
        "blocked-uri=https://partners.coway.com/en/partner/p/:token"
      );
    } finally {
      server.close();
      warnSpy.mockRestore();
    }
  });
});
