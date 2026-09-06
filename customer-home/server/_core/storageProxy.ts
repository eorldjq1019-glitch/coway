import type { Express, Request, Response, NextFunction } from "express";
import fs from "fs";
import path from "path";
import { ENV } from "./env.js";

export function registerStorageProxy(app: Express) {
  app.get("/manus-storage/*", async (req: Request, res: Response, next: NextFunction) => {
    const key = (req.params as Record<string, string>)[0];
    if (!key) {
      res.status(400).send("Missing storage key");
      return;
    }

    // Security check: prevent path traversal
    if (key.includes("..") || key.includes("\\") || key.startsWith("/")) {
      res.status(400).send("Invalid storage key");
      return;
    }

    // Disallow direct public access to sensitive admin asset keys
    if (key.startsWith("admin-assets/") || key.startsWith("internal/")) {
      res.status(403).send("Forbidden asset path");
      return;
    }

    // Check if local file exists in public/manus-storage or dist/manus-storage
    const localPublicPath = path.join(process.cwd(), "client", "public", "manus-storage", key);
    const localDistPath = path.join(process.cwd(), "dist", "manus-storage", key);
    if (fs.existsSync(localPublicPath) || fs.existsSync(localDistPath)) {
      return next();
    }

    if (!ENV.forgeApiUrl || !ENV.forgeApiKey) {
      res.set("Cache-Control", "no-store");
      res.status(404).send("Not found");
      return;
    }

    try {
      const forgeUrl = new URL(
        "v1/storage/presign/get",
        ENV.forgeApiUrl.replace(/\/+$/, "") + "/",
      );
      forgeUrl.searchParams.set("path", key);

      const forgeResp = await fetch(forgeUrl, {
        headers: { Authorization: `Bearer ${ENV.forgeApiKey}` },
      });

      if (!forgeResp.ok) {
        const body = await forgeResp.text().catch(() => "");
        console.error(`[StorageProxy] forge error: ${forgeResp.status} ${body}`);
        res.status(502).send("Storage backend error");
        return;
      }

      const { url } = (await forgeResp.json()) as { url: string };
      if (!url) {
        res.status(502).send("Empty signed URL from backend");
        return;
      }

      res.set("Cache-Control", "public, max-age=3600");
      res.redirect(307, url);
    } catch (err) {
      console.error("[StorageProxy] failed:", err);
      res.status(502).send("Storage proxy error");
    }
  });
}
