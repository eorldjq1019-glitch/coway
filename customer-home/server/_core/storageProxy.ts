import type { Express, Request, Response, NextFunction } from "express";
import fs from "fs";
import path from "path";
import { ENV } from "./env.js";

export const BLOCKED_STORAGE_PREFIXES = [
  "auditLogs/",
  "hq-reports/",
  "admin-assets/",
  "internal/",
  "partner-docs/",
  "generated/",
] as const;

const ALLOWED_MEDIA_REGEX = /\.(png|jpg|jpeg|webp|gif|svg|avif|woff2|woff|mp4|webm)$/i;

export function registerStorageProxy(app: Express) {
  app.get("/manus-storage/*", async (req: Request, res: Response, next: NextFunction) => {
    const rawKey = (req.params as Record<string, string>)[0];
    if (!rawKey) {
      res.set("Cache-Control", "no-store");
      res.status(400).send("Missing storage key");
      return;
    }

    // 1. Path normalization & security checks
    let key: string;
    try {
      key = decodeURIComponent(rawKey);
    } catch {
      res.set("Cache-Control", "no-store");
      res.status(400).send("Invalid storage key");
      return;
    }

    const hasPathTraversal = key.split("/").some((segment) => segment === ".." || segment === ".");
    if (key.startsWith("/") || key.includes("\\") || key.includes("\0") || hasPathTraversal) {
      res.set("Cache-Control", "no-store");
      res.status(400).send("Invalid storage key");
      return;
    }

    // 2. Explicit blocklist: sensitive prefixes
    if (BLOCKED_STORAGE_PREFIXES.some((prefix) => key.startsWith(prefix))) {
      res.set("Cache-Control", "no-store");
      res.status(403).send("Forbidden asset path");
      return;
    }

    // 3. Local file check
    const localPublicPath = path.join(process.cwd(), "client", "public", "manus-storage", key);
    const localDistPath = path.join(process.cwd(), "dist", "manus-storage", key);
    if (fs.existsSync(localPublicPath) || fs.existsSync(localDistPath)) {
      return next();
    }

    // 4. Remote proxy allowlist: (a) flat key (0 slashes) OR (b) nested key under products/
    const isFlat = !key.includes("/");
    const isProductNested = key.startsWith("products/");
    const isAllowedPath = isFlat || isProductNested;

    if (!isAllowedPath || !ALLOWED_MEDIA_REGEX.test(key)) {
      // 5. Otherwise 403
      res.set("Cache-Control", "no-store");
      res.status(403).send("Forbidden asset path");
      return;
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
        res.set("Cache-Control", "no-store");
        res.status(502).send("Storage backend error");
        return;
      }

      const { url } = (await forgeResp.json()) as { url: string };
      if (!url) {
        res.set("Cache-Control", "no-store");
        res.status(502).send("Empty signed URL from backend");
        return;
      }

      res.set("Cache-Control", "no-store");
      res.redirect(307, url);
    } catch (err) {
      console.error("[StorageProxy] failed:", err);
      res.set("Cache-Control", "no-store");
      res.status(502).send("Storage proxy error");
    }
  });
}
