import express, { type Express, type Request, type Response, type NextFunction } from "express";
import crypto from "node:crypto";
import { z } from "zod";
import { assertRateLimit } from "../rateLimit.js";
import { saveClientError, getClientErrorsSummary } from "../db/clientErrors.js";
import { resolveFirebaseUser } from "./firebaseAuth.js";

const clientErrorSchema = z.object({
  message: z.string().min(1).max(32768),
  stack: z.string().max(32768).optional().nullable(),
  url: z.string().max(32768).optional().nullable(),
  userAgent: z.string().max(32768).optional().nullable(),
  viewport: z.string().max(100).optional().nullable(),
  ts: z.union([z.number(), z.string()]).optional().nullable(),
  buildId: z.string().max(100).optional().nullable(),
  sessionId: z.string().max(100).optional().nullable(),
});

export function registerClientErrorRoute(app: Express): void {
  const jsonParser = express.json({
    limit: "32kb",
    type: ["application/json", "text/plain", "*/*"],
  });

  const payloadTooLargeHandler = (err: any, _req: Request, res: Response, next: NextFunction) => {
    if (err?.status === 413 || err?.type === "entity.too.large") {
      return res.status(413).json({ error: "PAYLOAD_TOO_LARGE", message: "32KB limit exceeded" });
    }
    next(err);
  };

  app.post(
    "/api/client-error",
    jsonParser,
    payloadTooLargeHandler,
    async (req: Request, res: Response) => {
      try {
        if (!req.body || typeof req.body !== "object" || Object.keys(req.body).length === 0) {
          return res.status(400).json({ error: "BAD_REQUEST", message: "Empty or invalid body" });
        }

        const parsed = clientErrorSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            error: "BAD_REQUEST",
            message: "Schema validation failed",
            details: parsed.error.issues.map((i) => i.message),
          });
        }

        const ip = (req.ip || req.socket.remoteAddress || "127.0.0.1").split(",")[0].trim();
        const ipHash = crypto.createHash("sha256").update(ip).digest("hex").slice(0, 16);

        try {
          await assertRateLimit(`client-error:min:${ipHash}`, { maxRequests: 20, windowMs: 60_000 });
          await assertRateLimit(`client-error:day:${ipHash}`, { maxRequests: 50, windowMs: 86_400_000 });
        } catch (rateErr: any) {
          if (rateErr?.message?.includes("요청이 너무 많습니다")) {
            return res.status(429).json({ error: "TOO_MANY_REQUESTS", message: "Rate limit exceeded" });
          }
          throw rateErr;
        }

        await saveClientError({
          message: parsed.data.message,
          stack: parsed.data.stack,
          url: parsed.data.url,
          userAgent: parsed.data.userAgent,
          viewport: parsed.data.viewport,
          buildId: parsed.data.buildId,
          sessionId: parsed.data.sessionId,
          ipHash,
        });

        // 204 No Content, body logging forbidden
        return res.status(204).end();
      } catch {
        return res.status(500).json({ error: "INTERNAL_SERVER_ERROR" });
      }
    }
  );

  const getHandler = async (req: Request, res: Response) => {
    try {
      const user = await resolveFirebaseUser(req);
      if (!user || !["manager", "president", "super_admin"].includes(user.role)) {
        return res.status(403).json({ error: "FORBIDDEN", message: "Manager access required" });
      }
      const summary = await getClientErrorsSummary();
      return res.json({ ok: true, summary });
    } catch {
      return res.status(500).json({ error: "INTERNAL_SERVER_ERROR" });
    }
  };

  app.get("/api/client-error", getHandler);
  app.get("/api/client-errors", getHandler);
}
