import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { login } from "./admin-qa/auth.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.resolve(__dirname, "..");

function loadPlaywright() {
  const req = createRequire(path.join(APP_DIR, "package.json"));
  try {
    return req("playwright");
  } catch {}
  try {
    const parentReq = createRequire(path.join(APP_DIR, "..", "package.json"));
    return parentReq("playwright");
  } catch (err) {
    console.error(`[repro] Failed to load playwright: ${err.message}`);
    process.exit(1);
  }
}

export async function runKanbanDragRepro({ base = "http://localhost:3002", headless = true } = {}) {
  const { chromium } = loadPlaywright();
  console.log(`[kanban-repro] Launching browser, base=${base}...`);
  const browser = await chromium.launch({ headless });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  const consoleLogs = [];
  page.on("console", (msg) => {
    const text = msg.text();
    consoleLogs.push({ type: msg.type(), text });
    if (text.includes("[kanban-drag]") || text.includes("handleDrop") || text.includes("DragEvent")) {
      console.log(`[browser-console] ${text}`);
    }
  });

  try {
    console.log("[kanban-repro] Logging in...");
    await login(page, base);

    console.log("[kanban-repro] Navigating to /admin/customers...");
    await page.goto(`${base}/admin/customers`, { waitUntil: "domcontentloaded", timeout: 20000 });

    const board = page.locator("[data-lead-card-board]");
    await board.waitFor({ state: "visible", timeout: 15000 });

    const card = page.locator("[data-lead-card]").first();
    const hasCard = await card.isVisible({ timeout: 5000 }).catch(() => false);
    if (!hasCard) {
      console.log("[kanban-repro] No cards in current board view. Empty board check pass.");
      await browser.close();
      return { success: true, reason: "empty_board", events: [] };
    }

    console.log("[kanban-repro] Found card. Testing Playwright locator.dragTo() vs HTML5 DragEvent...");

    // 1. Attempt locator.dragTo()
    const targetCol = page.locator("[data-kanban-column='consulting']").first();
    let dragToWorked = false;
    try {
      await card.dragTo(targetCol, { timeout: 3000 });
      dragToWorked = true;
    } catch (e) {
      console.log(`[kanban-repro] locator.dragTo() result: ${e.message}`);
    }

    // 2. HTML5 DragEvent dispatch with DataTransfer sequence
    console.log("[kanban-repro] Testing HTML5 DragEvent dispatch sequence (dragstart -> dragenter -> dragover -> drop -> dragend)...");
    const eventSequence = await page.evaluate(async () => {
      const seq = [];
      const cardEl = document.querySelector("[data-lead-card]");
      const colEl = document.querySelector("[data-kanban-column='consulting']") || document.querySelector("[data-kanban-column='lost']");
      if (!cardEl || !colEl) return ["card or column not found"];

      const dt = new DataTransfer();
      cardEl.addEventListener("dragstart", () => seq.push("dragstart"), { once: true });
      colEl.addEventListener("dragenter", () => seq.push("dragenter"), { once: true });
      colEl.addEventListener("dragover", () => seq.push("dragover"), { once: true });
      colEl.addEventListener("drop", () => seq.push("drop"), { once: true });
      cardEl.addEventListener("dragend", () => seq.push("dragend"), { once: true });

      cardEl.dispatchEvent(new DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: dt }));
      colEl.dispatchEvent(new DragEvent("dragenter", { bubbles: true, cancelable: true, dataTransfer: dt }));
      colEl.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt }));
      colEl.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt }));
      cardEl.dispatchEvent(new DragEvent("dragend", { bubbles: true, cancelable: true, dataTransfer: dt }));

      return seq;
    });

    console.log(`[kanban-repro] Event sequence recorded: ${eventSequence.join(" -> ")}`);
    await browser.close();
    return { success: true, dragToWorked, eventSequence, consoleLogs };
  } catch (err) {
    console.error(`[kanban-repro] Error: ${err.message}`);
    await browser.close().catch(() => {});
    return { success: false, error: err.message };
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  const base = args.find((a) => a.startsWith("http")) || "http://localhost:3002";
  runKanbanDragRepro({ base, headless: !args.includes("--headed") })
    .then((res) => {
      console.log("[kanban-repro] Result:", JSON.stringify(res, null, 2));
      process.exit(res.success ? 0 : 1);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
