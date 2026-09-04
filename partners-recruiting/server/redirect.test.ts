import { describe, it, expect } from "vitest";
import http from "http";
import { createPartnersApp } from "./index.js";

describe("M43: partners-recruiting /partner/p/:token 301 redirect", () => {
  it("redirects legacy partner URLs with HTTP 301 to customer-home portal", async () => {
    const app = createPartnersApp();
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const port = (server.address() as any).port;

    try {
      const res = await fetch(`http://127.0.0.1:${port}/partner/p/partner-token-abc`, {
        redirect: "manual",
      });

      expect(res.status).toBe(301);
      const location = res.headers.get("location") || "";
      expect(location).toContain("/partner/p/partner-token-abc");
    } finally {
      server.close();
    }
  });
});
