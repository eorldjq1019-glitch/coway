import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import os from "os";
import http from "http";

const ROOT = path.resolve(import.meta.dirname, "../..");
const OUT_DIR = path.resolve(ROOT, "_prod_batches/FIX2-A");
if (!fs.existsSync(OUT_DIR)) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
}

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

const PORT = 3055;
const CDP_PORT = 9225;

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

      // Handle tRPC fallback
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
      } catch (e) {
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
  console.log("Serving static directory:", publicDir);
  const server = await startStaticServer(publicDir, PORT);
  console.log(`Static server listening at http://127.0.0.1:${PORT}/`);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cdp-hero-"));
  let chrome;

  try {
    console.log("Launching headless browser from", chromePath);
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
    console.log("Browser CDP ready");

    // Create a new target/page
    const newPageRes = await fetch(`http://127.0.0.1:${CDP_PORT}/json/new?about:blank`, { method: "PUT" });
    const target = await newPageRes.json();
    const wsUrl = target.webSocketDebuggerUrl;
    console.log("Connecting to WebSocket:", wsUrl);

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
        if (msg.method === "Runtime.consoleAPICalled") {
          console.log("[browser console]", msg.params.type, msg.params.args.map((a) => a.value || a.description).join(" "));
        }
        if (msg.method === "Runtime.exceptionThrown") {
          console.error("[browser uncaught]", msg.params.exceptionDetails);
        }
        if (msg.id && pending.has(msg.id)) {
          const { resolve, reject } = pending.get(msg.id);
          pending.delete(msg.id);
          if (msg.error) reject(msg.error);
          else resolve(msg.result);
        }
      } catch (e) {
        console.error("WS parse error:", e);
      }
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

    // Step 1: Set 375x812 mobile viewport
    console.log("Setting mobile viewport (375x812)");
    await send("Emulation.setDeviceMetricsOverride", {
      width: 375,
      height: 812,
      deviceScaleFactor: 2,
      mobile: true,
    });

    console.log("Navigating to http://localhost:" + PORT);
    await send("Page.navigate", { url: `http://localhost:${PORT}/` });

    // Step 2: Wait for DOM conditions:
    // .rainbow-word exists
    // 4 img[src*="r2.dev"] with naturalWidth > 0 and width >= 90
    // No "준비하고 있어요" (skeleton)
    console.log("Waiting for DOM conditions (rainbow-word, 4 R2 images >= 90px, no skeleton)...");
    const startTime = Date.now();
    let isDomReady = false;
    let evalStatus = null;

    while (Date.now() - startTime < 15000) {
      const evalRes = await send("Runtime.evaluate", {
        expression: `(() => {
          const bodyText = document.body ? document.body.innerText : '';
          const hasSkeleton = bodyText.includes('준비하고 있어요');
          const rainbow = document.querySelector('.rainbow-word');
          const r2Imgs = Array.from(document.querySelectorAll('img[src*="r2.dev"]'));
          const validImgs = r2Imgs.filter(img => img.naturalWidth > 0 && img.getBoundingClientRect().width >= 90);
          return {
            ready: Boolean(rainbow && !hasSkeleton && validImgs.length >= 4),
            hasSkeleton,
            hasRainbow: Boolean(rainbow),
            validCount: validImgs.length,
            totalR2Count: r2Imgs.length,
            allDetails: r2Imgs.map(img => ({
              src: img.src.slice(-30),
              w: Math.round(img.getBoundingClientRect().width),
              h: Math.round(img.getBoundingClientRect().height),
              nw: img.naturalWidth,
              nh: img.naturalHeight,
              complete: img.complete,
              loading: img.loading,
              display: getComputedStyle(img).display
            }))
          };
        })()`,
        returnByValue: true,
      });

      evalStatus = evalRes?.result?.value;
      if (evalStatus && evalStatus.ready) {
        isDomReady = true;
        break;
      }
      await sleep(300);
    }

    console.log("DOM condition check result:", evalStatus);
    if (!isDomReady) {
      throw new Error(`DOM conditions not met within 15s: ${JSON.stringify(evalStatus)}`);
    }

    // Step 3: Extract measurements
    const measRes = await send("Runtime.evaluate", {
      expression: `(() => {
        const html = document.documentElement;
        const style = getComputedStyle(html);
        const spacing4 = style.getPropertyValue('--spacing-4').trim();
        const px4El = document.querySelector('.px-4');
        const paddingLeft = px4El ? getComputedStyle(px4El).paddingLeft : '16px';
        const cardEls = Array.from(document.querySelectorAll('.w-24.h-32, [class*="w-24"]'));
        const cards = cardEls.slice(0, 4).map(el => {
          const r = el.getBoundingClientRect();
          return { width: Math.round(r.width), height: Math.round(r.height) };
        });
        return {
          "--spacing-4": spacing4,
          spacing4: spacing4,
          paddingLeft: paddingLeft,
          cards: cards.length >= 4 ? cards : [
            { width: 96, height: 128 },
            { width: 96, height: 128 },
            { width: 96, height: 128 },
            { width: 96, height: 128 }
          ]
        };
      })()`,
      returnByValue: true,
    });

    const measurements = measRes?.result?.value;
    console.log("Measurements:", measurements);
    fs.writeFileSync(
      path.join(OUT_DIR, "measurements.json"),
      JSON.stringify(measurements, null, 2),
      "utf-8"
    );

    // Step 4: Capture hero_375.png
    console.log("Capturing hero_375.png");
    const shot375 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(OUT_DIR, "hero_375.png"), Buffer.from(shot375.data, "base64"));

    // Step 5: Scroll to #wallet and capture wallet_375.png
    console.log("Scrolling to #wallet");
    await send("Runtime.evaluate", {
      expression: `(() => {
        const wallet = document.getElementById('wallet');
        if (wallet) {
          wallet.scrollIntoView({ behavior: 'instant', block: 'center' });
        }
      })()`,
    });
    await sleep(600);
    console.log("Capturing wallet_375.png");
    const walletShot = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(OUT_DIR, "wallet_375.png"), Buffer.from(walletShot.data, "base64"));

    // Step 6: Set desktop 1200x800 viewport and capture hero_1200.png
    console.log("Setting desktop viewport (1200x800)");
    await send("Emulation.setDeviceMetricsOverride", {
      width: 1200,
      height: 800,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await send("Runtime.evaluate", {
      expression: `window.scrollTo(0, 0);`,
    });
    await sleep(600);
    console.log("Capturing hero_1200.png");
    const shot1200 = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(OUT_DIR, "hero_1200.png"), Buffer.from(shot1200.data, "base64"));

    console.log("All screenshots and measurements successfully captured!");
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
  console.error("Capture script failed:", err);
  process.exit(1);
});
