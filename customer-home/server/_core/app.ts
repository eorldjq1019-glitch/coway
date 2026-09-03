import express, { type Express } from "express";
import crypto from "crypto";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth.js";
import { registerStorageProxy } from "./storageProxy.js";
import { appRouter } from "../routers.js";
import { createContext } from "./context.js";
import { validateCoreEnv } from "./env.js";
import { sdk } from "./sdk.js";
import { deleteHeartbeatJob } from "./heartbeat.js";
import { parse as parseCookie } from "cookie";
import { COOKIE_NAME } from "../../shared/const.js";
import {
  createAuditLog,
  getScheduledPublicationByTaskUid,
  updateScheduledPublicationStatus,
  upsertSceneProductOrders,
} from "../db.js";
import { captureServerError } from "./monitoring.js";
import { buildHealthHandler } from "./health.js";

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

  app.post("/api/scheduled/publishScene", async (req, res) => {
    try {
      const user = await sdk.authenticateRequest(req);
      if (!user.isCron || !user.taskUid) {
        return res.status(403).json({ error: "cron-only" });
      }
      const publication = await getScheduledPublicationByTaskUid(user.taskUid);
      if (!publication || publication.status !== "scheduled") {
        return res.json({ ok: true, skipped: "orphan-or-completed" });
      }
      const productIds = Array.isArray(publication.productIds)
        ? publication.productIds
        : [];
      await upsertSceneProductOrders(
        productIds.map((productId, index) => ({
          sceneId: publication.sceneId,
          productId,
          sortOrder: index,
          status: "published" as const,
          updatedBy: publication.createdBy,
        }))
      );
      await updateScheduledPublicationStatus(user.taskUid, "completed");
      await createAuditLog({
        actorId: publication.createdBy,
        action: "publication.execute",
        entityType: "scene",
        entityId: publication.sceneId,
        afterJson: { taskUid: user.taskUid, productIds },
      });
      const session = parseCookie(req.headers.cookie ?? "")[COOKIE_NAME] ?? "";
      if (session) await deleteHeartbeatJob(user.taskUid, session);
      return res.json({ ok: true, published: publication.sceneId });
    } catch (error) {
      return res.status(500).json({
        error: {
          code: "SCHEDULED_PUBLICATION_FAILED",
          message: error instanceof Error ? error.message : String(error),
        },
        requestId: res.locals.requestId,
        timestamp: new Date().toISOString(),
      });
    }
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
