import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import http from "node:http";

const { mockGetPublished } = vi.hoisted(() => ({
  mockGetPublished: vi.fn().mockResolvedValue([
    { id: "p1", name: "아이콘 정수기", visible: true, sortOrder: 1, version: 1 },
  ]),
}));

vi.mock("./db.js", () => ({
  getPublishedProducts: mockGetPublished,
  CatalogUnavailableError: class CatalogUnavailableError extends Error {},
}));

vi.mock("./db/featureFlags.js", () => ({
  listFeatureFlags: vi.fn().mockResolvedValue([{ key: "catalog_v2", isEnabled: true }]),
  listFeatureFlagsWithState: vi.fn().mockResolvedValue({ flags: [{ key: "catalog_v2", isEnabled: true }], state: "fresh" }),
  setFeatureFlag: vi.fn(),
}));

import { createApp } from "./_core/app.js";

describe("tRPC responseMeta Cache-Control Headers", () => {
  let server: http.Server;
  let baseUrl: string;

  beforeAll(async () => {
    const { app } = createApp({ env: { ...process.env, NODE_ENV: "test" } });
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, () => resolve());
    });
    const addr = server.address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  });

  it("1. 공개 캐시 대상 쿼리(products.published)는 s-maxage 헤더 반환", async () => {
    const res = await fetch(`${baseUrl}/api/trpc/products.published`);
    expect(res.status).toBe(200);

    const cacheHeader = res.headers.get("cache-control");
    expect(cacheHeader).toBeDefined();
    expect(cacheHeader).toContain("s-maxage=5");
    expect(cacheHeader).toContain("stale-while-revalidate=10");
    expect(cacheHeader).toContain("public");
  });

  it("2. 공개 캐시 대상 쿼리(featureFlags.publicFlags)는 s-maxage 헤더 반환", async () => {
    const res = await fetch(`${baseUrl}/api/trpc/featureFlags.publicFlags`);
    expect(res.status).toBe(200);

    const cacheHeader = res.headers.get("cache-control");
    expect(cacheHeader).toBeDefined();
    expect(cacheHeader).toContain("s-maxage=10");
    expect(cacheHeader).toContain("stale-while-revalidate=20");
  });

  it("3. 비공개/미인증 차단 엔드포인트는 no-store 반환", async () => {
    const res = await fetch(`${baseUrl}/api/trpc/partnerAdmin.leads`);
    expect(res.status).toBe(401);

    const cacheHeader = res.headers.get("cache-control");
    expect(cacheHeader).toBeDefined();
    expect(cacheHeader).toContain("no-store");
  });

  it("4. 혼합 배치 쿼리(products.published + featureFlags.publicFlags)는 s-maxage=5 반환", async () => {
    const res = await fetch(`${baseUrl}/api/trpc/products.published,featureFlags.publicFlags?batch=1`);
    expect(res.status).toBe(200);

    const cacheHeader = res.headers.get("cache-control");
    expect(cacheHeader).toBeDefined();
    expect(cacheHeader).toContain("s-maxage=5");
    expect(cacheHeader).toContain("stale-while-revalidate=10");
    expect(cacheHeader).toContain("public");
  });
});
