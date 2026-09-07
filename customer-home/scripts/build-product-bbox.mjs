import fs from "node:fs";
import path from "node:path";
import https from "node:https";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const MANIFEST_PATH = path.join(ROOT_DIR, "shared/productImageManifest.json");
const OUTPUT_PATH = path.join(ROOT_DIR, "shared/productImageBBox.json");
const CACHE_DIR = path.join(ROOT_DIR, ".cache/thumbs");

export function getCutoutList() {
  if (!fs.existsSync(MANIFEST_PATH)) {
    throw new Error(`Manifest not found at: ${MANIFEST_PATH}`);
  }
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf-8"));
  const baseUrl = manifest.baseUrl || "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev";
  const cutouts = [];

  for (const [cat, catObj] of Object.entries(manifest.categories || {})) {
    for (const prod of (catObj.products || [])) {
      for (const img of (prod.images || [])) {
        if (img.full && img.full.includes("_bg")) continue;
        cutouts.push({
          category: cat,
          full: img.full,
          thumb: img.thumb,
          sha1: img.sha1,
          url: `${baseUrl}/${img.thumb}`,
        });
      }
    }
  }
  return { baseUrl, cutouts };
}

export function checkBBoxJson() {
  if (!fs.existsSync(OUTPUT_PATH)) {
    console.error(`❌ [build-product-bbox --check] JSON not found at: ${OUTPUT_PATH}`);
    process.exit(1);
  }
  const { cutouts } = getCutoutList();
  const raw = JSON.parse(fs.readFileSync(OUTPUT_PATH, "utf-8"));
  const keys = Object.keys(raw);

  if (keys.length !== cutouts.length) {
    console.error(`❌ [build-product-bbox --check] Count mismatch: JSON has ${keys.length}, manifest cutouts = ${cutouts.length}`);
    process.exit(1);
  }

  for (const c of cutouts) {
    const item = raw[c.full];
    if (!item) {
      console.error(`❌ [build-product-bbox --check] Missing key: ${c.full}`);
      process.exit(1);
    }
    if (typeof item.w !== "number" || item.w <= 0 || typeof item.h !== "number" || item.h <= 0) {
      console.error(`❌ [build-product-bbox --check] Invalid bbox dimensions for ${c.full}: w=${item.w}, h=${item.h}`);
      process.exit(1);
    }
    if (item.x < 0 || item.y < 0 || item.x + item.w > 1.05 || item.y + item.h > 1.05) {
      console.error(`❌ [build-product-bbox --check] Bbox out of range for ${c.full}: x=${item.x}, y=${item.y}, w=${item.w}, h=${item.h}`);
      process.exit(1);
    }
  }

  console.log(`✅ [build-product-bbox --check] PASS: ${keys.length}/${cutouts.length} cutout bboxes valid (all w>0, h>0).`);
  process.exit(0);
}

function downloadFile(url, destPath) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(destPath);
    https.get(url, (res) => {
      if (res.statusCode !== 200) {
        file.close();
        fs.unlinkSync(destPath);
        return reject(new Error(`Failed to download ${url}: HTTP ${res.statusCode}`));
      }
      res.pipe(file);
      file.on("finish", () => file.close(() => resolve()));
    }).on("error", (err) => {
      file.close();
      if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
      reject(err);
    });
  });
}

async function computeBBoxForBuffer(buffer) {
  const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let minX = info.width, maxX = -1, minY = info.height, maxY = -1;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const a = data[(y * info.width + x) * 4 + 3];
      if (a > 10) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return { x: 0, y: 0, w: 1, h: 1, iw: info.width, ih: info.height };
  }

  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;
  return {
    x: Number((minX / info.width).toFixed(4)),
    y: Number((minY / info.height).toFixed(4)),
    w: Number((bw / info.width).toFixed(4)),
    h: Number((bh / info.height).toFixed(4)),
    iw: info.width,
    ih: info.height,
  };
}

async function buildAll() {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const { cutouts } = getCutoutList();
  console.log(`Processing ${cutouts.length} cutout images...`);

  const bboxMap = {};
  const concurrency = 16;
  let cursor = 0;

  async function worker() {
    while (cursor < cutouts.length) {
      const idx = cursor++;
      const item = cutouts[idx];
      const cachePath = path.join(CACHE_DIR, `${item.sha1}.webp`);

      if (!fs.existsSync(cachePath) || fs.statSync(cachePath).size === 0) {
        await downloadFile(item.url, cachePath);
      }

      const buf = fs.readFileSync(cachePath);
      const bbox = await computeBBoxForBuffer(buf);
      bboxMap[item.full] = bbox;
    }
  }

  const workers = Array.from({ length: concurrency }, () => worker());
  await Promise.all(workers);

  // Sort keys alphabetically for clean diff
  const sortedMap = {};
  for (const k of Object.keys(bboxMap).sort()) {
    sortedMap[k] = bboxMap[k];
  }

  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(sortedMap, null, 2), "utf-8");
  console.log(`✅ Saved ${Object.keys(sortedMap).length} bboxes to ${OUTPUT_PATH}`);

  checkBBoxJson();
}

if (process.argv.includes("--check")) {
  checkBBoxJson();
} else {
  buildAll().catch((err) => {
    console.error("❌ build-product-bbox failed:", err);
    process.exit(1);
  });
}
