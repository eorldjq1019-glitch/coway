import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import http from "node:http";

const { testProducts } = vi.hoisted(() => ({
  testProducts: [
    { id: "air-purifier", name: "노블 공기청정기", category: "공기청정기", image: "/manus-storage/product-air-purifier-real.png", visible: true, sortOrder: 0, version: 1 },
    { id: "massage-chair", name: "비렉스 안마의자", category: "안마의자", image: "/manus-storage/product-massage-chair-real.png", visible: true, sortOrder: 1, version: 1 },
    { id: "water-purifier", name: "아이콘 정수기 2", category: "정수기", image: "/manus-storage/product-water-purifier-real.png", visible: true, sortOrder: 2, version: 1 },
    { id: "induction", name: "노블 인덕션 프리덤", category: "인덕션", image: "/manus-storage/product-induction-real.png", visible: true, sortOrder: 3, version: 1 },
    { id: "bidet", name: "룰루 더블케어 비데", category: "비데", image: "/manus-storage/product-bidet-real.png", visible: true, sortOrder: 4, version: 1 },
    { id: "water-softener", name: "스킨플러스 연수기", category: "연수기", image: "/manus-storage/product-water-softener-real.png", visible: true, sortOrder: 5, version: 1 },
    { id: "mattress", name: "비렉스 스마트 매트리스", category: "매트리스", image: "/manus-storage/product-mattress-real.png", visible: true, sortOrder: 6, version: 1 },
    { id: "style-care", name: "스타일케어 의류청정기", category: "의류청정기", image: "/manus-storage/product-style-care-real.png", visible: true, sortOrder: 7, version: 1 },
    { id: "dehumidifier", name: "노블 제습기", category: "제습기", image: "/manus-storage/product-dehumidifier-real.png", visible: true, sortOrder: 8, version: 1 },
  ],
}));

vi.mock("./db.js", async () => {
  const actual = await vi.importActual<any>("./db.js");
  const { normalizeProductImage } = await import("../shared/productImageFallback.js");
  return {
    ...actual,
    getPublishedProducts: vi.fn().mockResolvedValue(testProducts.map(normalizeProductImage)),
    CatalogUnavailableError: class CatalogUnavailableError extends Error {},
  };
});

import { createApp } from "./_core/app.js";

describe("products.published image normalization integration", () => {
  let server: http.Server;
  let baseUrl: string;

  beforeAll(async () => {
    const { app } = createApp({ env: { ...process.env, NODE_ENV: "test" } });
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, () => resolve()));
    const addr = server.address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it("products.published 응답의 9개 상품 이미지가 전부 R2 webp 썸네일로 정규화되어 반환된다", async () => {
    const res = await fetch(`${baseUrl}/api/trpc/products.published`);
    expect(res.status).toBe(200);

    const json = (await res.json()) as any;
    const items = json.result.data.json;
    expect(items).toHaveLength(9);

    console.log(`HTTP_CODE: ${res.status}`);
    console.log("PUBLISHED_PRODUCTS_IMAGE_JSON:");
    console.log(JSON.stringify(items.map((i: any) => ({ id: i.id, image: i.image })), null, 2));

    for (const item of items) {
      expect(item.image).toMatch(/^https:\/\/pub-[a-zA-Z0-9]+\.r2\.dev\/products\//);
      expect(item.image).toMatch(/\.thumb\.webp$/);
      expect(item.image.includes("_bg")).toBe(false);
      expect(item.image.startsWith("/manus-storage/")).toBe(false);
    }
  });
});
