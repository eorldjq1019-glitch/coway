import http from "node:http";
import { validateMode } from "./fault-proxy.mjs";

export async function createControlServer({ fsProxy, pgProxy, token }) {
  if (!token || typeof token !== "string") {
    throw new Error("Control server requires a non-empty token");
  }

  const server = http.createServer(async (req, res) => {
    const authHeader = req.headers["x-lane-token"];
    if (authHeader !== token) {
      res.writeHead(401, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "Unauthorized: invalid x-lane-token" }));
      return;
    }

    const url = new URL(req.url, `http://${req.headers.host || "127.0.0.1"}`);

    if (req.method === "GET" && (url.pathname === "/status" || url.pathname === "/fault")) {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({
        fs: fsProxy ? fsProxy.getMode() : "none",
        pg: pgProxy ? pgProxy.getMode() : "none",
      }));
      return;
    }

    if (req.method === "POST" && url.pathname === "/fault") {
      let bodyText = "";
      req.on("data", (chunk) => { bodyText += chunk.toString(); });
      req.on("end", () => {
        try {
          const body = JSON.parse(bodyText || "{}");
          const { target, mode } = body;

          if (target !== "fs" && target !== "pg") {
            res.writeHead(400, { "content-type": "application/json" });
            res.end(JSON.stringify({ error: `Invalid target: ${target}. Must be 'fs' or 'pg'` }));
            return;
          }

          try {
            validateMode(mode);
          } catch (valErr) {
            res.writeHead(400, { "content-type": "application/json" });
            res.end(JSON.stringify({ error: valErr.message }));
            return;
          }

          if (target === "fs" && fsProxy) {
            fsProxy.setMode(mode);
          } else if (target === "pg" && pgProxy) {
            pgProxy.setMode(mode);
          }

          res.writeHead(200, { "content-type": "application/json" });
          res.end(JSON.stringify({ ok: true, target, mode }));
        } catch (err) {
          res.writeHead(400, { "content-type": "application/json" });
          res.end(JSON.stringify({ error: "Invalid JSON body" }));
        }
      });
      return;
    }

    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "Not Found" }));
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  const url = `http://127.0.0.1:${port}`;

  return {
    server,
    port,
    url,
    close: async () => new Promise((resolve) => server.close(resolve)),
  };
}
