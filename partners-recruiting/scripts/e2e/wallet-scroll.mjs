import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import os from "os";
import http from "http";

const ROOT = path.resolve(import.meta.dirname, "../../..");
const CHROME_PATHS = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  process.env.CHROME_BIN,
];
const chromePath = CHROME_PATHS.find((p) => p && fs.existsSync(p));
if (!chromePath) {
  console.error("Chrome or Edge binary not found");
  process.exit(1);
}

const PORT = 3066;
const CDP_PORT = 9233;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".json": "application/json",
};

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForHttp(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status < 500) return true;
    } catch {}
    await sleep(200);
  }
  throw new Error(`Timeout waiting for ${url}`);
}

function startStaticServer(publicDir, port) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const parsedUrl = new URL(req.url, `http://localhost:${port}`);
      const pathname = parsedUrl.pathname;

      if (pathname.startsWith("/api/trpc")) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify([{ result: { data: { json: [] } } }]));
        return;
      }

      let filePath = path.join(publicDir, pathname);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(publicDir, "index.html");
      }

      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME[ext] || "application/octet-stream";

      try {
        const content = fs.readFileSync(filePath);
        res.writeHead(200, { "Content-Type": contentType });
        res.end(content);
      } catch {
        res.writeHead(404, { "Content-Type": "text/plain" });
        res.end("Not Found");
      }
    });

    server.listen(port, () => {
      resolve(server);
    });
  });
}

async function run() {
  const publicDir = path.resolve(ROOT, "partners-recruiting/dist/public");
  if (!fs.existsSync(publicDir)) {
    console.error("dist/public not found. Please build partners-recruiting first.");
    process.exit(1);
  }

  const server = await startStaticServer(publicDir, PORT);
  console.log(`Static server listening at http://127.0.0.1:${PORT}/`);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cdp-scroll-"));
  let chrome;

  try {
    chrome = spawn(chromePath, [
      "--headless=new",
      `--remote-debugging-port=${CDP_PORT}`,
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      `--user-data-dir=${tmpDir}`,
      "about:blank",
    ]);

    await waitForHttp(`http://127.0.0.1:${CDP_PORT}/json/version`, 10000);

    const newPageRes = await fetch(`http://127.0.0.1:${CDP_PORT}/json/new?about:blank`, { method: "PUT" });
    const target = await newPageRes.json();
    const wsUrl = target.webSocketDebuggerUrl;

    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.onopen = resolve;
      ws.onerror = reject;
    });

    let msgId = 1;
    const pending = new Map();
    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.id && pending.has(msg.id)) {
          const { resolve, reject } = pending.get(msg.id);
          pending.delete(msg.id);
          if (msg.error) reject(msg.error);
          else resolve(msg.result);
        }
      } catch {}
    };

    function send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = msgId++;
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });
    }

    await send("Page.enable");
    await send("Runtime.enable");

    // 375px mobile viewport
    await send("Emulation.setDeviceMetricsOverride", {
      width: 375,
      height: 812,
      deviceScaleFactor: 2,
      mobile: true,
    });

    await send("Page.navigate", { url: `http://localhost:${PORT}/` });
    await sleep(2000);

    console.log("Beginning 8 scroll increments of 400px at 375px viewport...");
    for (let i = 1; i <= 8; i++) {
      const scrollY = i * 400;
      await send("Runtime.evaluate", {
        expression: `(() => {
          window.scrollTo(0, ${scrollY});
          window.dispatchEvent(new Event('scroll'));
        })()`,
      });
      await sleep(150);
    }

    await sleep(500);

    // Read wallet section text and amount
    const evalRes = await send("Runtime.evaluate", {
      expression: `(() => {
        const wallet = document.querySelector('#wallet');
        if (!wallet) return { found: false };
        const amountEl = wallet.querySelector('.font-display');
        const text = wallet.innerText || '';
        return {
          found: true,
          amountText: amountEl ? amountEl.innerText : null,
          fullText: text
        };
      })()`,
      returnByValue: true,
    });

    const result = evalRes?.result?.value;
    console.log("Wallet evaluation result:", result);

    if (!result || !result.found) {
      throw new Error("Wallet section #wallet not found on page!");
    }

    const amount = result.amountText || "0원";
    console.log(`[wallet-scroll] 실측 지갑 금액 at 375px: ${amount}`);

    if (amount === "0원" || amount === "0") {
      throw new Error(`Wallet amount remained 0원 after 8 scroll increments! Actual: ${amount}`);
    }

    console.log("✅ [wallet-scroll] SUCCESS: Wallet amount is non-zero after real scroll!");
    ws.close();
  } finally {
    if (chrome) {
      chrome.kill("SIGKILL");
    }
    server.close();
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {}
  }
}

run().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
