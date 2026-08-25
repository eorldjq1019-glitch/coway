import express from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { appRouter } from "../customer-home/server/routers.js";
import { createContext } from "../customer-home/server/_core/context.js";
import { captureServerError } from "../customer-home/server/_core/monitoring.js";

const app = express();
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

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

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "coway-root-api" });
});

export default app;
