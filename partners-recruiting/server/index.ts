import express from "express";
import { createServer } from "http";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import { handlePartnersTrack } from "./track.js";

export function createPartnersApp() {
  const app = express();

  app.use(express.json({ limit: "32kb" }));
  app.post("/api/track", handlePartnersTrack);

  // 301 redirect for legacy partner links (M43)
  app.get("/partner/p/:token", (req, res) => {
    const baseUrl = process.env.VITE_CUSTOMER_SITE_URL || "http://localhost:5173";
    const dest = `${baseUrl}/partner/p/${encodeURIComponent(req.params.token)}`;
    res.redirect(301, dest);
  });

  // Partner portal route (M11)
  app.get("/api/partner-portal/:token", (req, res) => {
    res.json({ ok: true, module: "partner-portal", token: req.params.token });
  });

  // Serve static files from dist/public in production
  const staticPath =
    process.env.NODE_ENV === "production"
      ? path.resolve(__dirname, "public")
      : path.resolve(__dirname, "..", "dist", "public");

  app.use(express.static(staticPath));

  // Handle client-side routing - serve index.html for all routes
  app.get("*", (_req, res) => {
    res.sendFile(path.join(staticPath, "index.html"));
  });

  return app;
}

async function startServer() {
  const app = createPartnersApp();
  const server = createServer(app);
  const port = process.env.PORT || 3000;

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}

if (!process.env.VITEST) {
  startServer().catch(console.error);
}
