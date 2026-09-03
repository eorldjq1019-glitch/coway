import express, { type Express } from "express";
import crypto from "crypto";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth.js";
import { registerStorageProxy } from "./storageProxy.js";
import { appRouter } from "../routers.js";
import { createContext } from "./context.js";
import { validateCoreEnv } from "./env.js";
import { captureServerError } from "./monitoring.js";
import { buildHealthHandler } from "./health.js";
import { handleTrackRequest } from "./track.js";
import { generateIcsFeed } from "../db/appointments.js";

interface HelmetCspOptions {
  contentSecurityPolicy?: {
    reportOnly?: boolean;
    directives?: Record<string, string[]>;
  };
}

export function helmet(options?: HelmetCspOptions) {
  return (_req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (options?.contentSecurityPolicy) {
      const { reportOnly, directives } = options.contentSecurityPolicy;
      const headerName = reportOnly ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy";
      if (directives) {
        const policy = Object.entries(directives)
          .map(([key, vals]) => `${key.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)} ${vals.join(" ")}`)
          .join("; ");
        res.setHeader(headerName, policy);
      }
    }
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("X-XSS-Protection", "1; mode=block");
    next();
  };
}

export function createApp(opts?: {
  env?: NodeJS.ProcessEnv;
}): { app: Express; configError: string | null } {
  const env = opts?.env ?? process.env;
  let configError: string | null = null;
  try {
    validateCoreEnv(env);
  } catch (err: unknown) {
    configError = err instanceof Error ? err.message : String(err);
  }

  const app = express();

  // Trust proxy for proper req.ip resolution behind reverse proxy / load balancer
  app.set("trust proxy", 1);

  // Content-Security-Policy (Report-Only) and security headers
  app.use(
    helmet({
      contentSecurityPolicy: {
        reportOnly: true,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", "data:", "https:"],
          connectSrc: ["'self'", "https:"],
        },
      },
    })
  );

  // Configure body parser with strict 1mb limit
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));

  // 413 Payload Too Large handler
  app.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err?.status === 413 || err?.type === "entity.too.large") {
      return res.status(413).json({ error: "PAYLOAD_TOO_LARGE", message: "요청 본문 크기가 1MB 한도를 초과했습니다." });
    }
    next(err);
  });

  // x-request-id middleware
  app.use((req, res, next) => {
    const requestId = req.header("x-request-id") || crypto.randomUUID();
    res.setHeader("x-request-id", requestId);
    res.locals.requestId = requestId;
    next();
  });

  // ② /api/health route registered first
  app.get("/api/health", buildHealthHandler(configError, env));

  // ③ If configError exists, block remaining /api/* calls with 503
  if (configError) {
    app.use("/api", (_req, res) => {
      res.status(503).json({ error: "CONFIG", message: configError });
    });
  }

  // ④ Remaining routes
  registerStorageProxy(app);
  registerOAuthRoutes(app);
  app.post("/api/track", handleTrackRequest);

  // iCalendar Feed for Appointments
  app.get("/api/calendar.ics", async (req, res) => {
    const token = typeof req.query.token === "string" ? req.query.token : undefined;
    if (!token) {
      return res.status(401).send("Unauthorized: token required");
    }
    const ics = await generateIcsFeed(token);
    res.setHeader("Content-Type", "text/calendar; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="appointments.ics"');
    res.send(ics);
  });

  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
      onError({ error, path }) {
        captureServerError(error, { path });
      },
    })
  );

  return { app, configError };
}
