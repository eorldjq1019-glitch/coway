import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import express from "express";
import http from "http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import type { AddressInfo } from "net";
import {
  registerStoreSeoRoutes,
  setTemplateOverrideForTest,
  resetStaticIndexCacheForTest,
  loadIndexTemplate,
  staticIndexOrigin,
} from "./_core/storeSeoRoutes.js";
import * as seoDataMod from "./seo/storeSeoData.js";
import * as monitoringMod from "./_core/monitoring.js";

const VALID_STATIC_HTML = `<!DOCTYPE html>
<html>
<head>
  <title>코웨이 정적 템플릿</title>
</head>
<body>
  <div id="root">
    <!--store-root:start-->
    <section><h1>기본 셸</h1></section>
    <!--store-root:end-->
  </div>
  <script src="/assets/main.js"></script>
</body>
</html>`;

describe("storeSeoTemplateFallback (정적 템플릿 폴백 검증)", () => {
  let app: express.Express;
  let server: http.Server;
  let baseUrl: string;
  const originalEnv = process.env.NODE_ENV;

  beforeEach(() => {
    process.env.NODE_ENV = "production";
    vi.restoreAllMocks();
    setTemplateOverrideForTest(() => null);
    resetStaticIndexCacheForTest();

    app = express();
    registerStoreSeoRoutes(app);
    server = app.listen(0);
    const port = (server.address() as AddressInfo).port;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterEach(async () => {
    process.env.NODE_ENV = originalEnv;
    setTemplateOverrideForTest(null);
    resetStaticIndexCacheForTest();
    vi.unstubAllGlobals();
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  const nativeFetch = globalThis.fetch;

  it("(a) 오버라이드 null + fetchStaticIndex 가 마커 있는 HTML 반환 -> 200, 렌더된 제목, <script 포함", async () => {
    vi.spyOn(seoDataMod, "getStoreSeoData").mockResolvedValue({
      type: "product",
      title: "아이콘 정수기2 | 코웨이",
      description: "정수기 상세",
      canonicalPath: "/product/p1",
      product: {
        id: "p1",
        name: "아이콘 정수기2",
        lowestMonthlyFee: 29900,
        specsTable: [],
        terms: [36],
        careTypes: ["방문"],
      },
      categories: [],
    });

    const mockFetch = vi.fn().mockImplementation((input: any, init?: any) => {
      const url = typeof input === "string" ? input : input?.url || "";
      if (url.includes("/index.html")) {
        return Promise.resolve(
          new Response(VALID_STATIC_HTML, {
            status: 200,
            headers: { "Content-Type": "text/html" },
          })
        );
      }
      return nativeFetch(input, init);
    });
    vi.stubGlobal("fetch", mockFetch);

    const res = await nativeFetch(`${baseUrl}/product/p1`);
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain("아이콘 정수기2");
    expect(text).toContain('<script src="/assets/main.js"></script>');
    expect(text).toContain("<!--store-root:start-->");
    expect(mockFetch).toHaveBeenCalled();
  });

  it("(b) fetch 가 404 -> 기존처럼 MINIMAL_HTML 및 no-store", async () => {
    const captureSpy = vi.spyOn(monitoringMod, "captureServerError").mockResolvedValue(undefined);
    const mockFetch = vi.fn().mockImplementation((input: any, init?: any) => {
      const url = typeof input === "string" ? input : input?.url || "";
      if (url.includes("/index.html")) {
        return Promise.resolve(
          new Response("Not Found", {
            status: 404,
            headers: { "Content-Type": "text/plain" },
          })
        );
      }
      return nativeFetch(input, init);
    });
    vi.stubGlobal("fetch", mockFetch);

    const res = await nativeFetch(`${baseUrl}/product/p1`);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const text = await res.text();
    expect(text).toContain('<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>코웨이</title></head><body><div id="root"></div></body></html>');
    expect(captureSpy).toHaveBeenCalledTimes(1);
  });

  it("(c) fetch 가 예외 -> MINIMAL_HTML, 예외가 밖으로 안 샘", async () => {
    const captureSpy = vi.spyOn(monitoringMod, "captureServerError").mockResolvedValue(undefined);
    const mockFetch = vi.fn().mockImplementation((input: any, init?: any) => {
      const url = typeof input === "string" ? input : input?.url || "";
      if (url.includes("/index.html")) {
        return Promise.reject(new Error("Network timeout or connection refused"));
      }
      return nativeFetch(input, init);
    });
    vi.stubGlobal("fetch", mockFetch);

    const res = await nativeFetch(`${baseUrl}/product/p1`);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const text = await res.text();
    expect(text).toContain('<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>코웨이</title></head><body><div id="root"></div></body></html>');
    expect(captureSpy).toHaveBeenCalledTimes(1);
  });

  it("(d) 두 번째 요청은 캐시라 fetch 호출 1회", async () => {
    vi.spyOn(seoDataMod, "getStoreSeoData").mockResolvedValue({
      type: "product",
      title: "정수기 | 코웨이",
      description: "설명",
      canonicalPath: "/product/p1",
      product: { id: "p1", name: "정수기", lowestMonthlyFee: null, specsTable: [], terms: [], careTypes: [] },
      categories: [],
    });

    let staticIndexFetchCount = 0;
    const mockFetch = vi.fn().mockImplementation((input: any, init?: any) => {
      const url = typeof input === "string" ? input : input?.url || "";
      if (url.includes("/index.html")) {
        staticIndexFetchCount++;
        return Promise.resolve(
          new Response(VALID_STATIC_HTML, {
            status: 200,
            headers: { "Content-Type": "text/html" },
          })
        );
      }
      return nativeFetch(input, init);
    });
    vi.stubGlobal("fetch", mockFetch);

    const res1 = await nativeFetch(`${baseUrl}/product/p1`);
    expect(res1.status).toBe(200);
    const res2 = await nativeFetch(`${baseUrl}/product/p1`);
    expect(res2.status).toBe(200);

    // fetch 는 원격 정적 index.html 요청 시 1회만 호출되어야 함
    expect(staticIndexFetchCount).toBe(1);
  });

  it("(e) staticIndexOrigin: SITE_URL 및 VERCEL_PROJECT_PRODUCTION_URL 비우면 DEFAULT_SITE_URL, 설정 시 해당 값, x-forwarded-host 조작 무시", async () => {
    const origSiteUrl = process.env.SITE_URL;
    const origVercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL;
    try {
      delete process.env.SITE_URL;
      delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
      expect(staticIndexOrigin()).toBe("https://coway.cowaygoodlife.kr");

      process.env.SITE_URL = "https://x.kr/";
      expect(staticIndexOrigin()).toBe("https://x.kr");

      delete process.env.SITE_URL;

      let fetchedUrl = "";
      const mockFetch = vi.fn().mockImplementation((input: any, init?: any) => {
        const url = typeof input === "string" ? input : input?.url || "";
        if (url.includes("/index.html")) {
          fetchedUrl = url;
          return Promise.resolve(
            new Response(VALID_STATIC_HTML, {
              status: 200,
              headers: { "Content-Type": "text/html" },
            })
          );
        }
        return nativeFetch(input, init);
      });
      vi.stubGlobal("fetch", mockFetch);

      vi.spyOn(seoDataMod, "getStoreSeoData").mockResolvedValue({
        type: "product",
        title: "아이콘 정수기2 | 코웨이",
        description: "정수기 상세",
        canonicalPath: "/product/p1",
        product: { id: "p1", name: "아이콘 정수기2", lowestMonthlyFee: 29900, specsTable: [], terms: [36], careTypes: ["방문"] },
        categories: [],
      });

      await nativeFetch(`${baseUrl}/product/p1`, {
        headers: { "x-forwarded-host": "evil.example" },
      });

      expect(fetchedUrl).toBe("https://coway.cowaygoodlife.kr/index.html");
    } finally {
      if (origSiteUrl !== undefined) process.env.SITE_URL = origSiteUrl;
      else delete process.env.SITE_URL;
      if (origVercelUrl !== undefined) process.env.VERCEL_PROJECT_PRODUCTION_URL = origVercelUrl;
      else delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    }
  });

  it("(f) loadIndexTemplate 가 임시 폴더의 customer-home/dist/index.html 를 찾음", () => {
    setTemplateOverrideForTest(null);
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "coway-test-"));
    try {
      const targetDir = path.join(tmpDir, "customer-home", "dist");
      fs.mkdirSync(targetDir, { recursive: true });
      const targetFile = path.join(targetDir, "index.html");
      const content = "<html><head><title>Temp Test</title></head><body><div id='root'></div></body></html>";
      fs.writeFileSync(targetFile, content, "utf8");

      const loaded = loadIndexTemplate(tmpDir);
      expect(loaded).toBe(content);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
