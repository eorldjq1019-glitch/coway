import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";

vi.mock("../server/ds/health.js", () => ({
  buildDsHealthHandler: () => (_req: any, res: any) => res.json({ status: "ok" }),
}));

import http from "node:http";
import app from "../api/index.js";

describe("PL-C3 partners-recruiting notFound.c3.test.ts", () => {
  let server: http.Server;
  let baseUrl: string;

  beforeAll(async () => {
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const address = server.address() as any;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it("존재하지 않는 화면 경로 GET /no-such-page -> 404, noindex, 브랜드 HTML, 무스크립트", async () => {
    const res = await fetch(`${baseUrl}/no-such-page`, {
      method: "GET",
      headers: { Accept: "text/html" },
    });

    expect(res.status).toBe(404);
    expect(res.headers.get("x-robots-tag")).toBe("noindex");
    expect(res.headers.get("cache-control")).toBe("public, s-maxage=60");
    const contentType = res.headers.get("content-type") || "";
    expect(contentType).toContain("text/html");

    const text = await res.text();
    expect(text).toContain("<title>페이지를 찾을 수 없습니다 | 코웨이 더좋은 공식대리점</title>");
    expect(text).toContain('href="/"');
    expect(text).toContain('href="/apply"');
    // CSP 영향 방지: 인라인/외부 스크립트 금지
    expect(text).not.toContain("<script");
  });

  it("존재하지 않는 화면 경로 HEAD /no-such-page -> 404, noindex", async () => {
    const res = await fetch(`${baseUrl}/no-such-page`, {
      method: "HEAD",
    });

    expect(res.status).toBe(404);
    expect(res.headers.get("x-robots-tag")).toBe("noindex");
  });

  it("존재하지 않는 API 경로 GET 및 POST /api/no-such -> 404 JSON", async () => {
    const resGet = await fetch(`${baseUrl}/api/no-such`, {
      method: "GET",
    });
    expect(resGet.status).toBe(404);
    expect(resGet.headers.get("content-type")).toContain("application/json");
    const jsonGet = (await resGet.json()) as any;
    expect(jsonGet).toEqual({ error: "NOT_FOUND" });

    const resPost = await fetch(`${baseUrl}/api/no-such-post`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ping: true }),
    });
    expect(resPost.status).toBe(404);
    expect(resPost.headers.get("content-type")).toContain("application/json");
    const jsonPost = (await resPost.json()) as any;
    expect(jsonPost).toEqual({ error: "NOT_FOUND" });
  });

  it("존재하는 서버 경로 GET /api/health -> 200", async () => {
    const res = await fetch(`${baseUrl}/api/health`, {
      method: "GET",
    });
    expect(res.status).toBe(200);
  });
});
