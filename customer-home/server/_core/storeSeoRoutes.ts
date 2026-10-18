import fs from "node:fs";
import path from "node:path";
import type { Express, Request, Response, NextFunction } from "express";
import { getStoreSeoData, BENEFIT_TABS } from "../seo/storeSeoData.js";
import { renderStorePage, renderFallbackPage } from "../seo/storeSeoRender.js";
import { generateStoreSitemap } from "../seo/storeSitemap.js";
import { captureServerError } from "./monitoring.js";
import { getProcessEnv } from "./env.js";
import { getPublishedGuides, getPublishedGuide } from "../../shared/guides/index.js";
import { renderGuideList, renderGuidePage } from "../seo/guideSeo.js";


const MINIMAL_HTML = '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>코웨이</title></head><body><div id="root"></div></body></html>';
const DEFAULT_SITE_URL = "https://coway.cowaygoodlife.kr";

export function resolveSiteUrl(env: NodeJS.ProcessEnv = getProcessEnv()): string {
  const raw = env.SITE_URL?.trim() || env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (!raw) return "";
  const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  return withProto.replace(/\/+$/, "");
}

let testTemplateOverride: (() => string | null) | null = null;
export function setTemplateOverrideForTest(fn: (() => string | null) | null) {
  testTemplateOverride = fn;
}

let testFetchStaticIndexOverride: (() => Promise<string | null>) | null = null;
export function setFetchStaticIndexOverrideForTest(fn: (() => Promise<string | null>) | null) {
  testFetchStaticIndexOverride = fn;
}

let staticIndexCache: { html: string; at: number } | null = null;
const STATIC_INDEX_CACHE_TTL_MS = 10 * 60 * 1000;

export function resetStaticIndexCacheForTest() {
  staticIndexCache = null;
}

export function loadIndexTemplate(baseDir: string = process.cwd()): string | null {
  if (testTemplateOverride) return testTemplateOverride();
  const candidates = [
    path.resolve(baseDir, "dist/index.html"),
    path.resolve(baseDir, "dist/public/index.html"),
    path.resolve(baseDir, "customer-home/dist/index.html"),
    path.resolve(baseDir, "customer-home/dist/public/index.html"),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return fs.readFileSync(p, "utf8");
  }
  return null;
}

export async function fetchStaticIndex(origin: string, fetchImpl: typeof fetch = fetch): Promise<string | null> {
  if (testFetchStaticIndexOverride) return testFetchStaticIndexOverride();
  const now = Date.now();
  if (staticIndexCache && now - staticIndexCache.at < STATIC_INDEX_CACHE_TTL_MS) {
    return staticIndexCache.html;
  }
  try {
    const url = `${origin.replace(/\/+$/, "")}/index.html`;
    const res = await fetchImpl(url, {
      signal: AbortSignal.timeout(3000),
      headers: { "x-store-seo-fallback": "1" },
    });
    if (res.status === 200) {
      const text = await res.text();
      if (text.includes('<div id="root"')) {
        staticIndexCache = { html: text, at: now };
        return text;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function staticIndexOrigin(): string {
  return resolveSiteUrl() || DEFAULT_SITE_URL;
}

async function handleSeoPage(req: Request, res: Response, next: NextFunction) {
  if (getProcessEnv().NODE_ENV !== "production") {
    return next();
  }
  if (req.params.tab && !(BENEFIT_TABS as readonly string[]).includes(req.params.tab)) {
    return res.redirect(301, "/benefits");
  }
  let template: string | null = null;
  try {
    template = loadIndexTemplate();
    if (!template) {
      template = await fetchStaticIndex(staticIndexOrigin());
    }
    if (!template) {
      await captureServerError(new Error("Index template not found"), { path: req.path, stage: "storeSeoRoutes" });
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).type("html").send(MINIMAL_HTML);
    }

    const siteUrl = resolveSiteUrl() || DEFAULT_SITE_URL;

    if (req.path === "/guide") {
      const guides = getPublishedGuides();
      if (guides.length === 0) {
        res.setHeader("Cache-Control", "public, s-maxage=60");
        return res.status(404).type("html").send(renderFallbackPage(template, { notFound: true }));
      }
      const rendered = renderGuideList(template, siteUrl);
      if (rendered === null) {
        await captureServerError(new Error("Guide marker missing"), { path: req.path, stage: "storeSeoRoutes" });
        res.setHeader("Cache-Control", "no-store");
        return res.status(200).type("html").send(renderFallbackPage(template, { notFound: false }));
      }
      res.setHeader("Cache-Control", "public, s-maxage=600, stale-while-revalidate=3600");
      return res.status(200).type("html").send(rendered);
    }

    if (req.path.startsWith("/guide/")) {
      const slug = req.params.slug;
      const guide = slug ? getPublishedGuide(slug) : null;
      if (!guide) {
        res.setHeader("Cache-Control", "public, s-maxage=60");
        return res.status(404).type("html").send(renderFallbackPage(template, { notFound: true }));
      }
      const rendered = renderGuidePage(template, guide, siteUrl);
      if (rendered === null) {
        await captureServerError(new Error("Guide marker missing"), { path: req.path, stage: "storeSeoRoutes" });
        res.setHeader("Cache-Control", "no-store");
        return res.status(200).type("html").send(renderFallbackPage(template, { notFound: false }));
      }
      res.setHeader("Cache-Control", "public, s-maxage=600, stale-while-revalidate=3600");
      return res.status(200).type("html").send(rendered);
    }

    const data = await getStoreSeoData(req.path, req.params);
    if (!data || data.notFound) {
      res.setHeader("Cache-Control", "public, s-maxage=60");
      return res.status(404).type("html").send(renderFallbackPage(template, { notFound: true }));
    }

    const rendered = renderStorePage(template, data, { siteUrl });
    if (rendered === null) {
      await captureServerError(new Error("Store marker missing"), { path: req.path, stage: "storeSeoRoutes" });
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).type("html").send(renderFallbackPage(template, { notFound: false }));
    }

    res.setHeader("Cache-Control", "public, s-maxage=600, stale-while-revalidate=3600");
    return res.status(200).type("html").send(rendered);
  } catch (err) {
    await captureServerError(err, { path: req.path, stage: "storeSeoRoutes" });
    const fallback = template || loadIndexTemplate() || (await fetchStaticIndex(staticIndexOrigin())) || MINIMAL_HTML;
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).type("html").send(renderFallbackPage(fallback, { notFound: false }));
  }
}

export function registerStoreSeoRoutes(app: Express) {
  const routes = ["/c/:slug", "/product/:id", "/benefits", "/benefits/:tab", "/reviews", "/guide", "/guide/:slug"];
  for (const route of routes) {
    app.get(route, handleSeoPage);
  }

  app.get("/sitemap-store.xml", async (_req, res) => {
    try {
      const siteUrl = resolveSiteUrl() || DEFAULT_SITE_URL;
      const xml = await generateStoreSitemap(siteUrl);
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader("Cache-Control", "public, s-maxage=3600");
      return res.status(200).send(xml);
    } catch (err) {
      await captureServerError(err, { stage: "storeSitemapRoute" });
      res.setHeader("Cache-Control", "no-store");
      return res.status(500).type("text/plain").send("Internal Server Error");
    }
  });
}
