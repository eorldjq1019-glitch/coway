process.on("unhandledRejection", (reason) => {
  console.warn("[Global Guard] unhandledRejection intercepted:", reason instanceof Error ? reason.message : reason);
});
process.on("uncaughtException", (err) => {
  console.warn("[Global Guard] uncaughtException intercepted:", err.message);
});

import "dotenv/config";
import express from "express";
import { createServer } from "http";
import net from "net";
import crypto from "crypto";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth.js";
import { registerStorageProxy } from "./storageProxy.js";
import { appRouter } from "../routers.js";
import { createContext } from "./context.js";
import { validateCoreEnv } from "./env.js";
import { serveStatic, setupVite } from "./vite.js";
import { sdk } from "./sdk.js";
import { deleteHeartbeatJob } from "./heartbeat.js";
import { parse as parseCookie } from "cookie";
import { COOKIE_NAME } from "../../shared/const.js";
import { createAuditLog, getScheduledPublicationByTaskUid, updateScheduledPublicationStatus, upsertSceneProductOrders } from "../db.js";
import { captureServerError } from "./monitoring.js";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  validateCoreEnv();
  const app = express();
  // Trust proxy for proper req.ip resolution behind reverse proxy / load balancer
  app.set("trust proxy", 1);
  const server = createServer(app);
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  app.use((req, res, next) => { const requestId = req.header("x-request-id") || crypto.randomUUID(); res.setHeader("x-request-id", requestId); res.locals.requestId = requestId; next(); });
  app.get("/api/health", (_req, res) => res.json({ ok: true, service: "rental-home-experience", timestamp: new Date().toISOString() }));
  registerStorageProxy(app);
  registerOAuthRoutes(app);
  app.post("/api/scheduled/publishScene", async (req, res) => {
    try {
      const user = await sdk.authenticateRequest(req);
      if (!user.isCron || !user.taskUid) return res.status(403).json({ error: "cron-only" });
      const publication = await getScheduledPublicationByTaskUid(user.taskUid);
      if (!publication || publication.status !== "scheduled") return res.json({ ok: true, skipped: "orphan-or-completed" });
      const productIds = Array.isArray(publication.productIds) ? publication.productIds : [];
      await upsertSceneProductOrders(productIds.map((productId, index) => ({ sceneId: publication.sceneId, productId, sortOrder: index, status: "published" as const, updatedBy: publication.createdBy })));
      await updateScheduledPublicationStatus(user.taskUid, "completed");
      await createAuditLog({ actorId: publication.createdBy, action: "publication.execute", entityType: "scene", entityId: publication.sceneId, afterJson: { taskUid: user.taskUid, productIds } });
      const session = parseCookie(req.headers.cookie ?? "")[COOKIE_NAME] ?? "";
      if (session) await deleteHeartbeatJob(user.taskUid, session);
      return res.json({ ok: true, published: publication.sceneId });
    } catch (error) { return res.status(500).json({ error: { code: "SCHEDULED_PUBLICATION_FAILED", message: error instanceof Error ? error.message : String(error) }, requestId: res.locals.requestId, timestamp: new Date().toISOString() }); }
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
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV !== "production") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}

startServer().catch(console.error);
