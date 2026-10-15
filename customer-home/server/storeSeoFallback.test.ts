import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import express from "express";
import type { AddressInfo } from "node:net";
import { registerStoreSeoRoutes, setTemplateOverrideForTest } from "./_core/storeSeoRoutes.js";
import { renderFallbackPage } from "./seo/storeSeoRender.js";
import * as seoDataMod from "./seo/storeSeoData.js";
import * as monitoringMod from "./_core/monitoring.js";

describe("renderFallbackPage - 실제 client/index.html", () => {
  const indexPath = path.resolve(process.cwd(), "client/index.html");
  const originalHtml = fs.readFileSync(indexPath, "utf8");

  it("notFound false: canonical·og:url 0개, title 원문 보존, 길이 차이는 두 태그 이내", () => {
    const out = renderFallbackPage(originalHtml, { notFound: false });
    expect(out).not.toMatch(/<link\s+[^>]*rel=["']canonical["'][^>]*>/i);
    expect(out).not.toMatch(/<meta\s+[^>]*property=["']og:url["'][^>]*>/i);
    expect(out).toContain("<title>우리집 렌탈 가이드 | 공간을 거닐며 고르는 가전</title>");
    const diff = originalHtml.length - out.length;
    expect(diff).toBeGreaterThan(0);
    expect(diff).toBeLessThan(250);
  });

  it("notFound true: noindex 1개, 제목 교체, canonical 0개", () => {
    const out = renderFallbackPage(originalHtml, { notFound: true });
    expect(out).toContain("<title>페이지를 찾을 수 없습니다 | 코웨이</title>");
    expect(out).toContain('<meta name="robots" content="noindex">');
    const robotsMatches = out.match(/<meta\s+[^>]*name=["']robots["'][^>]*>/gi);
    expect(robotsMatches?.length).toBe(1);
    expect(out).not.toMatch(/<link\s+[^>]*rel=["']canonical["'][^>]*>/i);
  });
});

describe("renderFallbackPage - 변형 입력", () => {
  it("작은따옴표, 속성 순서 반대, 대문자 canonical 제거", () => {
    const input = `<html><head><link rel='canonical' href='x'><link href="y" rel="canonical"><LINK REL="CANONICAL" HREF="z"></head></html>`;
    const out = renderFallbackPage(input, { notFound: false });
    expect(out).not.toMatch(/canonical/i);
  });

  it("기존 robots 메타태그가 있던 템플릿: noindex 하나만 남음", () => {
    const input = `<html><head><meta name="robots" content="index,follow"><title>기존</title></head></html>`;
    const out = renderFallbackPage(input, { notFound: true });
    expect(out).toContain('<meta name="robots" content="noindex">');
    expect(out).not.toContain("index,follow");
    const robotsMatches = out.match(/<meta\s+[^>]*name=["']robots["'][^>]*>/gi);
    expect(robotsMatches?.length).toBe(1);
  });

  it("</head> 없는 템플릿: 예외 없이 canonical만 제거", () => {
    const input = `<div><link rel="canonical" href="https://coway.com/test"><p>내용</p></div>`;
    const out = renderFallbackPage(input, { notFound: true });
    expect(out).not.toMatch(/canonical/i);
    expect(out).not.toContain("noindex");
    expect(out).toContain("<p>내용</p>");
  });
});

describe("storeSeoRoutes 폴백 및 혜택 탭 라우트", () => {
  let app: express.Express;
  let server: http.Server;
  let baseUrl: string;
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.NODE_ENV = "production";
    delete process.env.SITE_URL;
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    vi.restoreAllMocks();
    app = express();
    registerStoreSeoRoutes(app);
    server = app.listen(0);
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterEach(async () => {
    process.env = { ...originalEnv };
    setTemplateOverrideForTest(null);
    if (server) await new Promise<void>((r) => server.close(() => r()));
  });

  it("/benefits/xyz: 301 + location /benefits + getStoreSeoData 호출 0회", async () => {
    const spy = vi.spyOn(seoDataMod, "getStoreSeoData");
    const res = await fetch(`${baseUrl}/benefits/xyz`, { redirect: "manual" });
    expect(res.status).toBe(301);
    expect(res.headers.get("location")).toBe("/benefits");
    expect(spy).not.toHaveBeenCalled();
  });

  it("/benefits/card: 200 + getStoreSeoData 1회", async () => {
    const spy = vi.spyOn(seoDataMod, "getStoreSeoData").mockResolvedValue({
      type: "benefits",
      title: "제휴카드 혜택",
      description: "카드 혜택 안내",
      canonicalPath: "/benefits/card",
      categories: [],
    });
    setTemplateOverrideForTest(() => `<!DOCTYPE html><html><head><title>t</title></head><body><!--store-root:start--><h1>셸</h1><!--store-root:end--></body></html>`);
    const res = await fetch(`${baseUrl}/benefits/card`);
    expect(res.status).toBe(200);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("데이터 조회 예외 시 템플릿에 canonical이 있으면 응답에서 제거됨", async () => {
    setTemplateOverrideForTest(() => `<!DOCTYPE html><html><head><title>t</title><link rel="canonical" href="https://coway.com/old"></head><body>내용</body></html>`);
    vi.spyOn(seoDataMod, "getStoreSeoData").mockRejectedValue(new Error("DB 실패"));
    vi.spyOn(monitoringMod, "captureServerError").mockResolvedValue(undefined);
    const res = await fetch(`${baseUrl}/product/p1`);
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).not.toContain("canonical");
  });

  it("SITE_URL·VERCEL_PROJECT_PRODUCTION_URL 둘 다 비우면 성공 응답 canonical이 기본 주소로 시작", async () => {
    setTemplateOverrideForTest(() => `<!DOCTYPE html><html><head><title>t</title></head><body><!--store-root:start--><h1>셸</h1><!--store-root:end--></body></html>`);
    vi.spyOn(seoDataMod, "getStoreSeoData").mockResolvedValue({
      type: "home",
      title: "코웨이 홈",
      description: "설명",
      canonicalPath: "/",
      categories: [],
    });
    const res = await fetch(`${baseUrl}/product/p1`);
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain('href="https://coway.cowaygoodlife.kr/"');
  });
});
