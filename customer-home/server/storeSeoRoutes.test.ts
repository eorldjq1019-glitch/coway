import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import express from "express";
import http from "http";
import type { AddressInfo } from "net";
import { registerStoreSeoRoutes, setTemplateOverrideForTest, setFetchStaticIndexOverrideForTest } from "./_core/storeSeoRoutes.js";
import * as seoDataMod from "./seo/storeSeoData.js";
import * as monitoringMod from "./_core/monitoring.js";
import * as sitemapMod from "./seo/storeSitemap.js";
import * as dbMod from "./db.js";
import * as routesMod from "./_core/storeSeoRoutes.js";
import * as guidesMod from "../shared/guides/index.js";

const VALID_TEMPLATE = `<!DOCTYPE html><html><head><title>기존</title></head><body><!--store-root:start--><h1>셸</h1><!--store-root:end--></body></html>`;
const NO_MARKER_TEMPLATE = `<!DOCTYPE html><html><head><title>마커없음</title></head><body>내용</body></html>`;

describe("storeSeoRoutes (Express 라우트 통합 검증)", () => {
  let app: express.Express;
  let server: http.Server;
  let baseUrl: string;
  const originalEnv = process.env.NODE_ENV;

  beforeEach(async () => {
    process.env.NODE_ENV = "production";
    vi.restoreAllMocks();
    setTemplateOverrideForTest(() => VALID_TEMPLATE);
    setFetchStaticIndexOverrideForTest(async () => null);
    vi.spyOn(dbMod, "listPublicSystemConfigs").mockResolvedValue([]);
    vi.spyOn(routesMod, "fetchStaticIndex").mockResolvedValue(null);

    app = express();
    registerStoreSeoRoutes(app);
    // Dev 모드 테스트 시 next() 감지용 fallback 라우트
    app.use((_req, res) => {
      res.status(200).send("NEXT_PASSED");
    });

    server = app.listen(0);
    const port = (server.address() as AddressInfo).port;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterEach(async () => {
    process.env.NODE_ENV = originalEnv;
    setTemplateOverrideForTest(null);
    setFetchStaticIndexOverrideForTest(null);
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it("정상 페이지 요청: 200 및 캐시 헤더 (public, s-maxage=600, stale-while-revalidate=3600)", async () => {
    vi.spyOn(seoDataMod, "getStoreSeoData").mockResolvedValue({
      type: "product",
      title: "정수기2 | 코웨이",
      description: "설명",
      canonicalPath: "/product/icon2",
      product: {
        id: "icon2",
        name: "정수기2",
        lowestMonthlyFee: 29900,
        specsTable: [],
        terms: [36],
        careTypes: ["방문"],
      },
      categories: [{ name: "정수기", slug: "water", path: "/c/water" }],
    });

    const res = await fetch(`${baseUrl}/product/icon2`);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("public, s-maxage=600, stale-while-revalidate=3600");
    const text = await res.text();
    expect(text).toContain("정수기2");
  });

  it("없는 제품/카테고리: 404 및 템플릿 그대로 응답 (s-maxage=60)", async () => {
    vi.spyOn(seoDataMod, "getStoreSeoData").mockResolvedValue({ notFound: true });

    const res = await fetch(`${baseUrl}/product/unknown-prod`);
    expect(res.status).toBe(404);
    expect(res.headers.get("cache-control")).toBe("public, s-maxage=60");
    const text = await res.text();
    expect(text).toContain('<meta name="robots" content="noindex">');
    expect(text).toContain("<title>페이지를 찾을 수 없습니다 | 코웨이</title>");
    expect(text).toContain("<!--store-root:start-->");
  });

  it("템플릿 읽기 실패: 사이트 유지 200 및 no-store 헤더, captureServerError 1회", async () => {
    setTemplateOverrideForTest(() => null);
    const captureSpy = vi.spyOn(monitoringMod, "captureServerError").mockResolvedValue(undefined);

    const res = await fetch(`${baseUrl}/product/icon2`);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const text = await res.text();
    expect(text).toContain("<!DOCTYPE html>");
    expect(captureSpy).toHaveBeenCalledTimes(1);
  });

  it("마커 누락 템플릿: 200 및 no-store 헤더, 원본 템플릿 응답, captureServerError 1회", async () => {
    setTemplateOverrideForTest(() => NO_MARKER_TEMPLATE);
    const captureSpy = vi.spyOn(monitoringMod, "captureServerError").mockResolvedValue(undefined);
    vi.spyOn(seoDataMod, "getStoreSeoData").mockResolvedValue({
      type: "product",
      title: "정수기",
      description: "설명",
      canonicalPath: "/product/p1",
      product: { id: "p1", name: "정수기", lowestMonthlyFee: null, specsTable: [], terms: [], careTypes: [] },
      categories: [],
    });

    const res = await fetch(`${baseUrl}/product/p1`);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const text = await res.text();
    expect(text).toBe(NO_MARKER_TEMPLATE);
    expect(captureSpy).toHaveBeenCalledTimes(1);
  });

  it("데이터 조회 중 예외 발생: 200 및 no-store, 원본 템플릿 유지, captureServerError 1회", async () => {
    vi.spyOn(seoDataMod, "getStoreSeoData").mockRejectedValue(new Error("Firestore connection error"));
    const captureSpy = vi.spyOn(monitoringMod, "captureServerError").mockResolvedValue(undefined);

    const res = await fetch(`${baseUrl}/product/p1`);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const text = await res.text();
    expect(text).toBe(VALID_TEMPLATE);
    expect(captureSpy).toHaveBeenCalledTimes(1);
  });

  it("개발 모드(NODE_ENV !== 'production'): SEO 라우트가 next() 를 호출하여 개발 서버로 전달", async () => {
    process.env.NODE_ENV = "development";

    const res = await fetch(`${baseUrl}/c/water`);
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toBe("NEXT_PASSED");
  });

  it("/sitemap-store.xml: XML 응답에 공개 제품 및 카테고리 주소 포함, s-maxage=3600", async () => {
    const mockXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://coway.com/</loc></url>
  <url><loc>https://coway.com/c/water</loc></url>
  <url><loc>https://coway.com/product/icon2</loc></url>
</urlset>`;

    vi.spyOn(sitemapMod, "generateStoreSitemap").mockResolvedValue(mockXml);

    const res = await fetch(`${baseUrl}/sitemap-store.xml`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/xml");
    expect(res.headers.get("cache-control")).toBe("public, s-maxage=3600");
    const text = await res.text();
    expect(text).toContain("<loc>https://coway.com/c/water</loc>");
    expect(text).toContain("<loc>https://coway.com/product/icon2</loc>");
    expect(text).not.toContain("hidden");
  });

  it("/guide 및 /guide/:slug: 게시 전 또는 없을 때 404 및 noindex, DB 조회 0건", async () => {
    const seoDataSpy = vi.spyOn(seoDataMod, "getStoreSeoData");
    vi.spyOn(guidesMod, "getPublishedGuides").mockReturnValue([]);
    vi.spyOn(guidesMod, "getPublishedGuide").mockReturnValue(null);

    const resList = await fetch(`${baseUrl}/guide`);
    expect(resList.status).toBe(404);
    expect(resList.headers.get("cache-control")).toBe("public, s-maxage=60");
    const htmlList = await resList.text();
    expect(htmlList).toContain('content="noindex"');

    const resDetail = await fetch(`${baseUrl}/guide/rental-vs-buy`);
    expect(resDetail.status).toBe(404);
    expect(resDetail.headers.get("cache-control")).toBe("public, s-maxage=60");
    const htmlDetail = await resDetail.text();
    expect(htmlDetail).toContain('content="noindex"');

    // DB 조회(getStoreSeoData) 호출 없어야 함
    expect(seoDataSpy).not.toHaveBeenCalled();
  });

  it("실제 등록부 기준 /guide 및 /guide/hot-cold-ice 200, 본문 첫 문단 및 JSON-LD Article", async () => {
    const seoDataSpy = vi.spyOn(seoDataMod, "getStoreSeoData");

    const resList = await fetch(`${baseUrl}/guide`);
    expect(resList.status).toBe(200);
    expect(resList.headers.get("cache-control")).toBe("public, s-maxage=600, stale-while-revalidate=3600");
    const htmlList = await resList.text();
    expect(htmlList).toContain("렌탈 안내");
    expect(htmlList).toContain("/guide/hot-cold-ice");

    const resDetail = await fetch(`${baseUrl}/guide/hot-cold-ice`);
    expect(resDetail.status).toBe(200);
    expect(resDetail.headers.get("cache-control")).toBe("public, s-maxage=600, stale-while-revalidate=3600");
    const htmlDetail = await resDetail.text();
    expect(htmlDetail).toContain("정수기 기능은 크게 정수(실온), 냉수, 온수, 얼음으로 나뉩니다.");
    expect(htmlDetail).toContain('"@type":"Article"');

    expect(seoDataSpy).not.toHaveBeenCalled();
  });

  it("/guide 및 /guide/:slug: 게시 글 존재 시 200, 캐시 600, 내용 렌더링, DB 조회 0건", async () => {
    const seoDataSpy = vi.spyOn(seoDataMod, "getStoreSeoData");
    const mockGuide: guidesMod.Guide = {
      slug: "rental-vs-buy",
      title: "렌탈과 구매 차이점 비교 가이드",
      description: "설명",
      published: true,
      publishedAt: "2026-10-19",
      updatedAt: "2026-10-19T00:00:00.000Z",
      author: "코웨이 공식대리점",
      reviewer: "코웨이 공식대리점",
      sources: [],
      bodyMd: "## 비교 본문\n내용입니다.",
      faq: [],
      relatedCategorySlugs: [],
      relatedProductIds: [],
    };

    vi.spyOn(guidesMod, "getPublishedGuides").mockReturnValue([mockGuide]);
    vi.spyOn(guidesMod, "getPublishedGuide").mockReturnValue(mockGuide);

    const resList = await fetch(`${baseUrl}/guide`);
    expect(resList.status).toBe(200);
    expect(resList.headers.get("cache-control")).toBe("public, s-maxage=600, stale-while-revalidate=3600");
    const htmlList = await resList.text();
    expect(htmlList).toContain("렌탈 안내");
    expect(htmlList).toContain("렌탈과 구매 차이점 비교 가이드");

    const resDetail = await fetch(`${baseUrl}/guide/rental-vs-buy`);
    expect(resDetail.status).toBe(200);
    expect(resDetail.headers.get("cache-control")).toBe("public, s-maxage=600, stale-while-revalidate=3600");
    const htmlDetail = await resDetail.text();
    expect(htmlDetail).toContain("비교 본문");

    expect(seoDataSpy).not.toHaveBeenCalled();
  });
});

