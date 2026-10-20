import express, { type Express } from "express";
import fs from "fs";
import { type Server } from "http";
import { nanoid } from "nanoid";
import path from "path";
import { createServer as createViteServer } from "vite";
import viteConfig from "../../vite.config.js";
import { getActiveSharedRentalPlan } from "../db.js";
import { buildSharedPlanHead, injectSharedPlanHead } from "../sharePreview.js";

function getAdminBase(): string {
  const candidates = [
    path.resolve(import.meta.dirname, "../..", "client", "src", "lib", "adminPath.ts"),
    path.resolve(process.cwd(), "client/src/lib/adminPath.ts"),
    path.resolve(process.cwd(), "customer-home/client/src/lib/adminPath.ts"),
  ];
  for (const file of candidates) {
    if (fs.existsSync(file)) {
      const content = fs.readFileSync(file, "utf-8");
      const match = content.match(/ADMIN_BASE\s*=\s*"([^"]+)"/);
      if (match?.[1]) return match[1];
    }
  }
  throw new Error("[vite.ts] Could not find ADMIN_BASE in adminPath.ts");
}

const ADMIN_BASE = getAdminBase();
const adminHtmlName = `${ADMIN_BASE.replace(/^\//, "")}.html`;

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

  app.get("/r/:token", (req, res) => res.redirect(302, `/plan/${req.params.token}`));
  app.get("/plan/:token", async (req, res, next) => {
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

  app.get([ADMIN_BASE, `${ADMIN_BASE}/*`], async (req, res, next) => {
    try {
      const clientTemplate = path.resolve(
        import.meta.dirname,
        "../..",
        "client",
        adminHtmlName
      );
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/admin-main.tsx"`,
        `src="/src/admin-main.tsx?v=${nanoid()}"`
      );
      const page = await vite.transformIndexHtml(req.originalUrl, template);
      res
        .status(200)
        .set({
          "Content-Type": "text/html",
          "X-Robots-Tag": "noindex, nofollow",
          "Cache-Control": "no-store",
        })
        .end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });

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

export function serveStatic(app: Express, opts?: { staticDirs?: string[] }) {
  const distPublic = path.resolve(import.meta.dirname, "public");
  const localDistPublic = path.resolve(import.meta.dirname, "../dist/public");
  const clientPublic = path.resolve(import.meta.dirname, "../client/public");
  const subClientPublic = path.resolve(import.meta.dirname, "../../client/public");
  const projectDist = path.resolve(import.meta.dirname, "../../dist");
  const projectDistPublic = path.resolve(import.meta.dirname, "../../dist/public");

  const defaultStaticDirs = [
    projectDist,
    projectDistPublic,
    distPublic,
    localDistPublic,
    clientPublic,
    subClientPublic,
  ];

  const staticDirs = opts?.staticDirs ?? defaultStaticDirs.filter((d) => fs.existsSync(d));

  app.get("/r/:token", (req, res) => res.redirect(302, `/plan/${req.params.token}`));
  app.get("/plan/:token", async (req, res, next) => {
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

  app.get([ADMIN_BASE, `${ADMIN_BASE}/*`], (_req, res) => {
    for (const dir of staticDirs) {
      const opsPath = path.resolve(dir, adminHtmlName);
      if (fs.existsSync(opsPath)) {
        res.set({
          "X-Robots-Tag": "noindex, nofollow",
          "Cache-Control": "no-store",
        });
        return res.sendFile(opsPath);
      }
    }
    return res.status(404).send("Not Found");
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
