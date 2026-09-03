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

  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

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
