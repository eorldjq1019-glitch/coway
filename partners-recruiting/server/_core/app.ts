import express, { type Express, type Request, type Response, type NextFunction } from "express";
import { maskTokenPath } from "./tokenPath.js";

export function registerCspReport(app: Express): void {
  // CSP Report Collector: 무인증 POST, 16kb 본문 한도
  app.post(
    "/api/csp-report",
    express.json({
      limit: "16kb",
      type: ["application/csp-report", "application/reports+json"],
    }),
    (req: Request, res: Response) => {
      try {
        const body = req.body || {};
        const report = (body as any)["csp-report"] || (body as any).report || body;
        const documentUri = maskTokenPath(String(report["document-uri"] || report.documentUri || ""));
        const violatedDirective = report["violated-directive"] || report.violatedDirective || "";
        const blockedUri = maskTokenPath(String(report["blocked-uri"] || report.blockedUri || ""));

        console.warn(
          `[CSP] violation: document-uri=${documentUri}, violated-directive=${violatedDirective}, blocked-uri=${blockedUri}`
        );
        return res.status(204).end();
      } catch {
        return res.status(400).json({ error: "BAD_REQUEST" });
      }
    }
  );
}

export function createApp(): Express {
  const app = express();

  registerCspReport(app);

  // Configure general body parsers with strict 1mb limit
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));

  // 413 Payload Too Large handler
  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    if (err?.status === 413 || err?.type === "entity.too.large") {
      return res.status(413).json({
        error: "PAYLOAD_TOO_LARGE",
        message: "요청 본문 크기 한도를 초과했습니다.",
      });
    }
    next(err);
  });

  return app;
}

export default createApp;