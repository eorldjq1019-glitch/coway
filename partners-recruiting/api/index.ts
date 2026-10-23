import express from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { appRouter } from "../server/routers.js";
import { createContext } from "../server/_core/context.js";
import { captureServerError } from "../server/_core/monitoring.js";
import { shouldCaptureTrpcError } from "../server/_core/trpcErrorPolicy.js";
import { registerCspReport } from "../server/_core/app.js";
import { validateCoreEnv } from "../server/_core/env.js";
import { handlePartnersTrack } from "../server/track.js";
import { maintenanceGate, isEmergencyActive } from "../server/_core/maintenanceGate.js";
import { buildDsHealthHandler } from "../server/ds/health.js";
import { partnersApiNotFoundHandler, partnersNotFoundHandler } from "../server/notFoundHtml.js";

validateCoreEnv();

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ limit: "1mb", extended: true }));

registerCspReport(app);

app.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err?.status === 413 || err?.type === "entity.too.large") {
    return res.status(413).json({ error: "PAYLOAD_TOO_LARGE", message: "요청 본문 크기가 1MB 한도를 초과했습니다." });
  }
  next(err);
});

app.use(maintenanceGate);

app.get("/api/maintenance", async (_req, res) => {
  const active = await isEmergencyActive();
  res.json({ active });
});

app.use(
  "/api/trpc",
  createExpressMiddleware({
    router: appRouter,
    createContext,
    onError({ error, path, type }) {
      if (!shouldCaptureTrpcError(error)) return;
      captureServerError(error, { path, type });
    },
  })
);

app.post("/api/track", handlePartnersTrack);

app.get("/api/health", buildDsHealthHandler());

app.use(partnersApiNotFoundHandler);
app.use(partnersNotFoundHandler);

export default app;
