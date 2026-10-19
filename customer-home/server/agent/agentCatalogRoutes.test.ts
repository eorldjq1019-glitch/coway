import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import http from "http";
import type { AddressInfo } from "net";
import { createApp } from "../_core/app.js";
import * as catalogLoadMod from "../db/catalogLoad.js";
import * as pricingRulesReadMod from "../db/pricingRulesRead.js";
import { rateGuard } from "../db/rateGuard.js";
import { firestore } from "../_core/firestore.js";
import { DEFAULT_PRICING_RULES, type PriceTable } from "../../shared/pricing.js";

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      doc: vi.fn(() => ({ get: vi.fn(async () => ({ exists: false })) })),
      add: vi.fn(async () => ({ id: "mock" })),
    })),
  },
}));

const sampleTable: PriceTable = {
  terms: [36, 60],
  careTypes: [{ type: "visit", cycleMonths: 4, label: "방문관리" }],
  cells: {
    "general:36:visit": { monthlyFee: 31900 },
    "general:60:visit": { monthlyFee: 26900 },
  },
  autoDebitIncluded: true,
  version: 1,
};
const mockProducts = [
  {
    id: "prod_1",
    name: "아이콘 정수기2",
    model: "CHP-7211N",
    category: "정수기",
    visible: true,
    priceTable: sampleTable,
    specs: ["가로 18cm", "나노트랩 필터"],
    specsTable: [{ label: "크기", value: "180mm" }],
  },
  {
    id: "prod_hidden",
    name: "비공개 제품",
    model: "HIDDEN-01",
    category: "정수기",
    visible: false,
    priceTable: sampleTable,
  },
];
describe("agentCatalogRoutes 통합 검증", () => {
  let server: http.Server;
  let baseUrl: string;
  let app: any;

  beforeEach(async () => {
    vi.restoreAllMocks();
    vi.spyOn(catalogLoadMod, "getPublishedProducts").mockResolvedValue(mockProducts as any);
    vi.spyOn(pricingRulesReadMod, "getPublicPricingRules").mockResolvedValue(DEFAULT_PRICING_RULES);
    vi.spyOn(rateGuard, "checkRateGuardLimit").mockResolvedValue({ allowed: true });

    const created = createApp();
    app = created.app;
    server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const port = (server.address() as AddressInfo).port;
    baseUrl = `http://127.0.0.1:${port}`;
  });
  afterEach(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it("운영 진입점 연결: createApp().app 에 라우트 등록 확인 및 실호출", async () => {
    const routeLayers = app._router.stack.filter((l: any) => l.route);
    const paths = routeLayers.map((l: any) => l.route.path);
    expect(paths).toContain("/api/agent/products");
    expect(paths).toContain("/api/agent/products/:id");
    expect(paths).toContain("/api/agent/quote");

    const res = await fetch(`${baseUrl}/api/agent/products`);
    expect(res.status).toBe(200);
  });

  it("GET /api/agent/products: 공개 제품 반환, 캐시 헤더(max-age=60), 숨김 제품 제외", async () => {
    const res = await fetch(`${baseUrl}/api/agent/products`);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("public, max-age=60");
    const json = (await res.json()) as any;
    expect(json.items).toHaveLength(1);
    expect(json.items[0].id).toBe("prod_1");
    expect(json.items.some((p: any) => p.id === "prod_hidden")).toBe(false);
  });

  it("GET /api/agent/products/:id: 정상 200, 없는 제품 및 숨김 제품 404", async () => {
    const resOk = await fetch(`${baseUrl}/api/agent/products/prod_1`);
    expect(resOk.status).toBe(200);
    expect(resOk.headers.get("cache-control")).toBe("public, max-age=60");
    const jsonOk = (await resOk.json()) as any;
    expect(jsonOk.id).toBe("prod_1");

    const resNotFound = await fetch(`${baseUrl}/api/agent/products/non_existent`);
    expect(resNotFound.status).toBe(404);
    expect(await resNotFound.json()).toEqual(expect.objectContaining({ error: "product_not_found" }));

    const resHidden = await fetch(`${baseUrl}/api/agent/products/prod_hidden`);
    expect(resHidden.status).toBe(404);
    expect(await resHidden.json()).toEqual(expect.objectContaining({ error: "product_not_found" }));
  });

  it("x-forwarded-host 위조 시에도 제품 url 이 정식 주소로 고정된다", async () => {
    const res = await fetch(`${baseUrl}/api/agent/products/prod_1`, {
      headers: {
        "x-forwarded-host": "evil.example.com",
        "x-forwarded-proto": "http",
      },
    });
    expect(res.status).toBe(200);
    const json = (await res.json()) as any;
    expect(json.url).not.toContain("evil.example.com");
    expect(json.url).toMatch(/^https:\/\/coway\.cowaygoodlife\.kr\/product\/prod_1/);
  });

  it("POST /api/agent/quote: 견적 계산, penaltyAt 부재, 400(조합없음) 및 404(제품없음)", async () => {
    const resOk = await fetch(`${baseUrl}/api/agent/quote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: "prod_1", termMonths: 36, careType: "visit" }),
    });
    expect(resOk.status).toBe(200);
    const jsonOk = (await resOk.json()) as any;
    expect(jsonOk.monthlyFee).toBe(31900);
    expect(jsonOk.totalRental).toBe(31900 * 36);
    expect(jsonOk.penaltyAt).toBeUndefined();
    expect(jsonOk).not.toHaveProperty("penaltyAt");

    // 지원하지 않는 조합 -> 400 unsupported_term_or_care
    const resUnsupported = await fetch(`${baseUrl}/api/agent/quote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: "prod_1", termMonths: 36, careType: "self" }),
    });
    expect(resUnsupported.status).toBe(400);
    expect(await resUnsupported.json()).toEqual(expect.objectContaining({ error: "unsupported_term_or_care" }));

    // 존재하지 않는 제품 -> 404 product_not_found
    const resNoProd = await fetch(`${baseUrl}/api/agent/quote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: "missing_id", termMonths: 36, careType: "visit" }),
    });
    expect(resNoProd.status).toBe(404);
    expect(await resNoProd.json()).toEqual(expect.objectContaining({ error: "product_not_found" }));
  });

  it("429 레이트리밋 및 Retry-After 헤더 검증", async () => {
    vi.spyOn(rateGuard, "checkRateGuardLimit").mockResolvedValue({ allowed: false, remainingMs: 42000 });

    const resGet = await fetch(`${baseUrl}/api/agent/products`);
    expect(resGet.status).toBe(429);
    expect(resGet.headers.get("retry-after")).toBe("42");
    expect((await resGet.json() as any).error).toBe("TOO_MANY_REQUESTS");

    const resPost = await fetch(`${baseUrl}/api/agent/quote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: "prod_1", termMonths: 36, careType: "visit" }),
    });
    expect(resPost.status).toBe(429);
    expect(resPost.headers.get("retry-after")).toBe("42");
  });
  it("쓰기 함수(firestore set/update/add) 호출 0회 보장", async () => {
    let writeCalls = 0;
    const fakeDoc = {
      set: vi.fn(async () => { writeCalls++; }),
      update: vi.fn(async () => { writeCalls++; }),
      delete: vi.fn(async () => { writeCalls++; }),
    };
    vi.spyOn(firestore, "collection").mockImplementation(((name: string) => {
      if (name !== "rate_guard") {
        return {
          doc: vi.fn(() => fakeDoc),
          add: vi.fn(async () => { writeCalls++; return { id: "new" }; }),
        } as any;
      }
      return { doc: vi.fn(() => ({ get: vi.fn(async () => ({ exists: false })) })) } as any;
    }) as any);

    await fetch(`${baseUrl}/api/agent/products`);
    await fetch(`${baseUrl}/api/agent/products/prod_1`);
    await fetch(`${baseUrl}/api/agent/quote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: "prod_1", termMonths: 36, careType: "visit" }),
    });

    expect(writeCalls).toBe(0);
  });
});
