import { z } from "zod";
z.config({ jitless: true });

import { captureServerError } from "./monitoring.js";

process.on("unhandledRejection", (reason) => {
  captureServerError(reason, { source: "global" });
});
process.on("uncaughtException", (err) => {
  captureServerError(err, { source: "global" });
});

import "dotenv/config";
import { createServer } from "http";
import net from "net";
import { createApp } from "./app.js";
import { serveStatic, setupVite } from "./vite.js";
import { ENV } from "./env.js";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise((resolve) => {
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
  const { app, configError } = createApp();
  if (configError) {
    console.warn("[Core App] Server started with configuration warning/error:\n", configError);
  }

  const server = createServer(app);

  // development mode uses Vite, production mode uses static files
  if (!ENV.isProduction) {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(ENV.port || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}

startServer().catch(console.error);
