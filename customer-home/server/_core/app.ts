import express, { type Express } from "express";
import crypto from "crypto";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth.js";
import { registerStorageProxy } from "./storageProxy.js";
import { appRouter } from "../routers.js";
import { createContext } from "./context.js";
import { validateCoreEnv, ENV, getProcessEnv } from "./env.js";
import { registerCronRoutes } from "./cronRoutes.js";
import { registerCronBackupRoutes } from "./cronBackupRoutes.js";
import { registerCronPublicRoutes } from "./cronPublicRoutes.js";
import { verifyVercelSpendRawBody } from "../capacity/vercelSpendWebhook.js";
import { registerAgentIntakeRoutes } from "./agentIntakeRoutes.js";
import { registerSiteVerificationRoutes } from "./siteVerificationRoutes.js";
import { registerStoreSeoRoutes } from "./storeSeoRoutes.js";
import { registerClientErrorRoute } from "./clientErrorRoute.js";
import { captureServerError } from "./monitoring.js";
import { buildHealthHandler } from "./health.js";
import { handleTrackRequest } from "./track.js";
import { generateIcsFeed } from "../db/appointments.js";
import { CSP_DIRECTIVES, isCspEnforced } from "../../shared/csp.js";
import { saveCspReport } from "../db/cspReports.js";
import { assertRateLimit } from "../rateLimit.js";
import { jsonErrorHandler } from "./errorHandler.js";
import { shouldCaptureTrpcError } from "./trpcErrorPolicy.js";
import { readCounterRoutes } from "./qaReadCounter.js";
import { maintenanceGate } from "./maintenanceGate.js";
interface HelmetCspOptions { contentSecurityPolicy?: { reportOnly?: boolean; directives?: Record<string, string[]> }; }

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

export function createApp(opts?: { env?: NodeJS.ProcessEnv }): { app: Express; configError: string | null } {
  const env = opts?.env ?? getProcessEnv();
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
        reportOnly: !isCspEnforced(env.CSP_ENFORCE),
        directives: {
          defaultSrc: [...CSP_DIRECTIVES.defaultSrc], scriptSrc: [...CSP_DIRECTIVES.scriptSrc],
          styleSrc: [...CSP_DIRECTIVES.styleSrc], imgSrc: [...CSP_DIRECTIVES.imgSrc],
          fontSrc: [...CSP_DIRECTIVES.fontSrc], connectSrc: [...CSP_DIRECTIVES.connectSrc],
          frameAncestors: [...CSP_DIRECTIVES.frameAncestors], baseUri: [...CSP_DIRECTIVES.baseUri],
          formAction: [...CSP_DIRECTIVES.formAction], reportUri: [...CSP_DIRECTIVES.reportUri],
        },
      },
    })
  );

  // CSP Report Collector: 무인증 POST, 16kb 본문 한도, 레이트리밋, 7일 TTL 저장
  app.post(
    "/api/csp-report",
    express.json({ limit: "16kb", type: ["application/json", "application/csp-report", "application/reports+json"] }),
    async (req: express.Request, res: express.Response) => {
      try {
        const ip = req.ip || "127.0.0.1";
        await assertRateLimit(`csp-report:${ip}`, { maxRequests: 120, windowMs: 60_000 });
        const body = req.body || {};
        const report = (body as any)["csp-report"] || (body as any).report || body;
        await saveCspReport({
          report,
          userAgent: req.headers["user-agent"] as string,
          ip: req.ip,
        });
        return res.status(204).end();
      } catch (err: any) {
        if (err?.message?.includes("요청이 너무 많습니다")) {
          return res.status(429).json({ error: "TOO_MANY_REQUESTS" });
        }
        return res.status(400).json({ error: "BAD_REQUEST" });
      }
    }
  );
  // Client Error Collector (16kb limit, rate limited)
  registerClientErrorRoute(app);

  // Configure body parser with strict 1mb limit
  app.use(["/api/trpc/adminAssets.upload", "/api/trpc/partnerAdmin.uploadImage"], express.json({ limit: "5mb" }));
  app.use(express.json({ limit: "1mb", verify: verifyVercelSpendRawBody }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));

  // 413 Payload Too Large handler
  app.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err?.status === 413 || err?.type === "entity.too.large") {
      return res.status(413).json({ error: "PAYLOAD_TOO_LARGE", message: "요청 본문 크기 한도를 초과했습니다." });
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
  // Maintenance Gate: if emergency_killswitch is on, block remaining /api/*
  app.use(maintenanceGate);

  registerStorageProxy(app);
  registerOAuthRoutes(app);
  registerCronRoutes(app);
  registerCronBackupRoutes(app);
  registerCronPublicRoutes(app);
  registerAgentIntakeRoutes(app);
  registerSiteVerificationRoutes(app);
  registerStoreSeoRoutes(app);
  app.post("/api/track", handleTrackRequest);

  // iCalendar Feed for Appointments (Scoped & Signed via CALENDAR_FEED_SECRET)
  app.get("/api/calendar.ics", async (req, res) => {
    const token = typeof req.query.token === "string" ? req.query.token : undefined;
    const secret = env.CALENDAR_FEED_SECRET || ENV.calendarFeedSecret;
    if (!token || !secret) return res.status(401).send("Unauthorized: valid signed token required");
    const parts = token.split(".");
    if (parts.length !== 3) return res.status(401).send("Unauthorized: invalid token format");
    const [assigneeId, expiresAtStr, sig] = parts;
    const expiresAt = Number(expiresAtStr);
    if (!expiresAt || isNaN(expiresAt) || Date.now() > expiresAt) {
      return res.status(401).send("Unauthorized: token expired or invalid");
    }
    const expectedSig = crypto.createHmac("sha256", secret).update(`${assigneeId}:${expiresAtStr}`).digest("hex");
    try {
      const a = Buffer.from(sig, "hex"), b = Buffer.from(expectedSig, "hex");
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.status(401).send("Unauthorized: token signature mismatch");
    } catch {
      return res.status(401).send("Unauthorized: signature check failed");
    }
    let ics: string;
    try { ics = await generateIcsFeed(assigneeId === "all" ? "" : assigneeId); } catch { return res.status(500).send("Calendar feed unavailable"); }
    res.setHeader("Content-Type", "text/calendar; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="appointments.ics"');
    res.setHeader("Cache-Control", "no-store, private");
    res.setHeader("Referrer-Policy", "no-referrer").send(ics);
  });

  // tRPC API
  const PUBLIC_CACHEABLE = new Set(["products.published", "systemConfigs.public", "legal.get", "featureFlags.publicFlags", "pricingRules.get", "growthRules.public"]);
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
      responseMeta({ paths, type, errors }) {
        const canCache = errors.length === 0 && type === "query" && paths && paths.every((p) => PUBLIC_CACHEABLE.has(p));
        if (!canCache) return { headers: { "cache-control": "no-store" } };
        const isProducts = paths.includes("products.published");
        const isPublicFlags = paths.includes("featureFlags.publicFlags");
        let cacheControl = "public, s-maxage=60, stale-while-revalidate=300";
        if (isProducts) {
          cacheControl = "public, s-maxage=5, stale-while-revalidate=10";
        } else if (isPublicFlags) {
          cacheControl = "public, s-maxage=10, stale-while-revalidate=20";
        }
        return { headers: { "cache-control": cacheControl } };
      },
      onError({ error, path }) {
        if (!shouldCaptureTrpcError(error)) return;
        captureServerError(error, { path });
      },
    })
  );
  readCounterRoutes(app);
  app.use(jsonErrorHandler);

  return { app, configError };
}
