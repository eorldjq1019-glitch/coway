import type { Request, Response, NextFunction } from "express";

const PARTNERS_404_HTML = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>페이지를 찾을 수 없습니다 | 코웨이 더좋은 공식대리점</title>
  <meta name="robots" content="noindex">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0f172a; color: #f8fafc; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; box-sizing: border-box; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 12px; padding: 32px; max-width: 480px; width: 100%; text-align: center; box-shadow: 0 10px 25px rgba(0,0,0,0.3); }
    h1 { font-size: 24px; margin: 0 0 12px; font-weight: 700; color: #ffffff; }
    p { font-size: 15px; color: #94a3b8; line-height: 1.6; margin: 0 0 24px; }
    .links { display: flex; gap: 12px; justify-content: center; }
    a { display: inline-block; padding: 10px 18px; border-radius: 6px; text-decoration: none; font-size: 14px; font-weight: 600; }
    .btn-primary { background: #2563eb; color: #ffffff; }
    .btn-secondary { background: #334155; color: #e2e8f0; }
  </style>
</head>
<body>
  <div class="card">
    <h1>페이지를 찾을 수 없습니다</h1>
    <p>요청하신 페이지가 존재하지 않거나 주소가 변경되었습니다.<br>아래 링크를 통해 원하는 페이지로 이동하실 수 있습니다.</p>
    <div class="links">
      <a href="/" class="btn-primary">홈으로 이동</a>
      <a href="/apply" class="btn-secondary">파트너스 신청</a>
    </div>
  </div>
</body>
</html>`;

export function partnersApiNotFoundHandler(req: Request, res: Response, next: NextFunction): void {
  if (req.path === "/api" || req.path.startsWith("/api/")) {
    res.setHeader("Cache-Control", "no-store");
    res.status(404).type("application/json").json({ error: "NOT_FOUND" });
    return;
  }
  next();
}

export function partnersNotFoundHandler(req: Request, res: Response, _next: NextFunction): void {
  if (req.path === "/api" || req.path.startsWith("/api/")) {
    res.setHeader("Cache-Control", "no-store");
    res.status(404).type("application/json").json({ error: "NOT_FOUND" });
    return;
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.status(404).end();
    return;
  }

  res.status(404);
  res.setHeader("Cache-Control", "public, s-maxage=60");
  res.setHeader("X-Robots-Tag", "noindex");
  res.type("html").send(PARTNERS_404_HTML);
}
