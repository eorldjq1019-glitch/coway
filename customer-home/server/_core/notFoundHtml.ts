import fs from "node:fs";
import path from "node:path";
import type { Request, Response, NextFunction } from "express";
import { renderFallbackPage } from "../seo/storeSeoRender.js";
import { loadIndexTemplate } from "./storeSeoRoutes.js";

const MINIMAL_404_HTML = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>페이지를 찾을 수 없습니다 | 코웨이</title>
  <meta name="robots" content="noindex">
</head>
<body>
  <h1>페이지를 찾을 수 없습니다</h1>
  <p>요청하신 페이지가 존재하지 않거나 이동되었습니다.</p>
  <p><a href="/">홈으로 돌아가기</a></p>
</body>
</html>`;

export function apiNotFoundHandler(req: Request, res: Response, next: NextFunction): void {
  if (req.path === "/api" || req.path.startsWith("/api/")) {
    res.setHeader("Cache-Control", "no-store");
    res.status(404).type("application/json").json({ error: "NOT_FOUND" });
    return;
  }
  next();
}

export function notFoundHandler(req: Request, res: Response, _next: NextFunction): void {
  if (req.path === "/api" || req.path.startsWith("/api/")) {
    res.setHeader("Cache-Control", "no-store");
    res.status(404).type("application/json").json({ error: "NOT_FOUND" });
    return;
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.status(404).end();
    return;
  }

  let template: string | null = null;
  try {
    template = loadIndexTemplate();
  } catch {
    template = null;
  }

  if (!template) {
    const candidates = [
      path.resolve(process.cwd(), "dist/index.html"),
      path.resolve(process.cwd(), "dist/public/index.html"),
      path.resolve(process.cwd(), "customer-home/dist/index.html"),
      path.resolve(process.cwd(), "customer-home/dist/public/index.html"),
    ];
    for (const p of candidates) {
      if (fs.existsSync(p)) {
        try {
          template = fs.readFileSync(p, "utf8");
          break;
        } catch {
          // ignore read error
        }
      }
    }
  }

  const html = template ? renderFallbackPage(template, { notFound: true }) : MINIMAL_404_HTML;

  res.status(404);
  res.setHeader("Cache-Control", "public, s-maxage=60");
  res.setHeader("X-Robots-Tag", "noindex");
  res.type("html").send(html);
}
