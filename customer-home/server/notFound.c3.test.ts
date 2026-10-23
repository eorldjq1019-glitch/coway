import { describe, it, expect, beforeAll, afterAll } from "vitest";
import http from "node:http";
import { createApp } from "./_core/app.js";

describe("PL-C3 customer-home notFound.c3.test.ts", () => {
  let server: http.Server;
  let baseUrl: string;

  beforeAll(async () => {
    const { app } = createApp();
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

  it("존재하지 않는 화면 경로 GET /no-such-page -> 404 상태코드, X-Robots-Tag noindex, HTML 본문", async () => {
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
    expect(text).toMatch(/페이지를 찾을 수 없습니다|<title\b[^>]*>[\s\S]*?<\/title>/);
  });

  it("존재하지 않는 화면 경로 HEAD /no-such-page -> 404 상태코드, X-Robots-Tag noindex", async () => {
    const res = await fetch(`${baseUrl}/no-such-page`, {
      method: "HEAD",
    });

    expect(res.status).toBe(404);
    expect(res.headers.get("x-robots-tag")).toBe("noindex");
  });

  it("존재하지 않는 API 경로 GET 및 POST /api/no-such -> 404 상태코드, application/json, { error: 'NOT_FOUND' }", async () => {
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

  it("존재하는 서버 경로 GET /api/health -> 200 상태코드", async () => {
    const res = await fetch(`${baseUrl}/api/health`, {
      method: "GET",
    });
    expect(res.status).toBe(200);
  });
});
