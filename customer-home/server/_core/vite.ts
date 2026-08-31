import express, { type Express } from "express";
import fs from "fs";
import { type Server } from "http";
import { nanoid } from "nanoid";
import path from "path";
import { createServer as createViteServer } from "vite";
import viteConfig from "../../vite.config.js";
import { getActiveSharedRentalPlan } from "../db.js";
import { buildSharedPlanHead, injectSharedPlanHead } from "../sharePreview.js";

export async function setupVite(app: Express, server: Server) {
  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true as const,
  };

  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    server: serverOptions,
    appType: "custom",
  });

  app.get("/r/:token", async (req, res, next) => {
    try {
      const plan = await getActiveSharedRentalPlan(req.params.token);
      if (!plan) return next();
      const clientTemplate = path.resolve(import.meta.dirname, "../..", "client", "index.html");
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(`src="/src/main.tsx"`, `src="/src/main.tsx?v=${nanoid()}`);
      template = injectSharedPlanHead(template, buildSharedPlanHead(plan, req.params.token));
      const page = await vite.transformIndexHtml(req.originalUrl, template);
      res.status(200).set({ "Content-Type": "text/html", "Cache-Control": "no-cache" }).end(page);
    } catch (error) {
      vite.ssrFixStacktrace(error as Error);
      next(error);
    }
  });

  app.use(vite.middlewares);
  app.use("*", async (req, res, next) => {
    const url = req.originalUrl;

    try {
      const clientTemplate = path.resolve(
        import.meta.dirname,
        "../..",
        "client",
        "index.html"
      );

      // always reload the index.html file from disk incase it changes
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`
      );
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });
}

export function serveStatic(app: Express) {
  const distPublic = path.resolve(import.meta.dirname, "public");
  const localDistPublic = path.resolve(import.meta.dirname, "../dist/public");
  const clientPublic = path.resolve(import.meta.dirname, "../client/public");
  const subClientPublic = path.resolve(import.meta.dirname, "../../client/public");

  const staticDirs = [distPublic, localDistPublic, clientPublic, subClientPublic].filter((d) => fs.existsSync(d));

  app.get("/r/:token", async (req, res, next) => {
    try {
      const plan = await getActiveSharedRentalPlan(req.params.token);
      if (!plan) return next();
      const primaryDir = staticDirs[0] || distPublic;
      const template = await fs.promises.readFile(path.resolve(primaryDir, "index.html"), "utf-8");
      const page = injectSharedPlanHead(template, buildSharedPlanHead(plan, req.params.token));
      res.status(200).set({ "Content-Type": "text/html", "Cache-Control": "no-cache" }).end(page);
    } catch (error) {
      next(error);
    }
  });

  staticDirs.forEach((dir) => {
    app.use(express.static(dir));
  });

  // fall through to index.html if the file doesn't exist
  app.use("*", (_req, res) => {
    for (const dir of staticDirs) {
      const idxPath = path.resolve(dir, "index.html");
      if (fs.existsSync(idxPath)) {
        return res.sendFile(idxPath);
      }
    }
    res.status(404).send("Not Found");
  });
}
