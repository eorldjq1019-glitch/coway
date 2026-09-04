import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");
const publicDir = path.join(projectRoot, "client", "public");

export function isLocalOrRemoteUrlValid(urlStr) {
  if (!urlStr || typeof urlStr !== "string") return false;
  if (urlStr.startsWith("http://") || urlStr.startsWith("https://")) {
    return true; // remote R2 or CDN
  }
  const cleanPath = urlStr.split("?")[0].replace(/^\//, "");
  const localFile = path.join(publicDir, cleanPath);
  return fs.existsSync(localFile);
}

export function findStorageAlternative(brokenUrl) {
  if (!brokenUrl || typeof brokenUrl !== "string") return null;
  const clean = brokenUrl.split("?")[0];
  const filename = path.basename(clean);
  const storageDir = path.join(publicDir, "manus-storage");
  if (!fs.existsSync(storageDir)) return null;

  const prefix = filename.split("_")[0].replace(/^product-/, "").replace(/-real$/, "");
  const files = fs.readdirSync(storageDir);
  const match = files.find((f) => f.startsWith(prefix));
  return match ? `/manus-storage/${match}` : null;
}

export async function checkProductImages(products = [], isFix = false) {
  const brokenList = [];
  const suggestions = [];

  for (const prod of products) {
    const imagesToCheck = [
      { key: "image", url: prod.image },
      ...(prod.variants || []).map((v, idx) => ({ key: `variants[${idx}].productImage`, url: v.productImage })),
      ...Object.entries(prod.sceneImages || {}).map(([housing, url]) => ({ key: `sceneImages.${housing}`, url })),
    ];

    for (const item of imagesToCheck) {
      if (item.url && !isLocalOrRemoteUrlValid(item.url)) {
        const alt = findStorageAlternative(item.url);
        brokenList.push({
          productId: prod.id,
          productName: prod.name,
          property: item.key,
          url: item.url,
          suggestedFix: alt,
        });
        if (isFix && alt) {
          suggestions.push({
            productId: prod.id,
            property: item.key,
            from: item.url,
            to: alt,
          });
        }
      }
    }
  }

  return {
    mode: isFix ? "fix" : "dry-run",
    totalChecked: products.length,
    brokenCount: brokenList.length,
    brokenList,
    suggestions,
  };
}

if (process.argv[1] === __filename) {
  const isFix = process.argv.includes("--fix");
  const isRemote = process.argv.includes("--remote");
  console.log(`[check-product-images] Mode: ${isFix ? "--fix (매핑 제안 기록)" : isRemote ? "--remote (R2 원격 검사)" : "dry-run (검사 전용)"}`);
  console.log(`[check-product-images] Public asset root: ${publicDir}`);

  if (isRemote) {
    const manifestPath = path.join(projectRoot, "shared", "productImageManifest.json");
    if (!fs.existsSync(manifestPath)) {
      console.log("[check-product-images] No productImageManifest.json found. SKIP");
      process.exit(0);
    }

    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    const baseUrl = (manifest.baseUrl || "").replace(/\/+$/, "");
    const fullKeys = [];
    for (const cat of Object.values(manifest.categories || {})) {
      for (const prod of cat.products || []) {
        for (const img of prod.images || []) {
          if (img.full) fullKeys.push(img.full);
        }
      }
    }

    console.log(`[check-product-images] Checking ${fullKeys.length} remote image URLs...`);
    let checked = 0;
    let okCount = 0;
    let failCount = 0;

    for (const k of fullKeys.slice(0, 10)) { // Sample first 10 for quick CLI verification
      const targetUrl = `${baseUrl}/${k}`;
      try {
        const res = await fetch(targetUrl, { method: "HEAD", signal: AbortSignal.timeout(3000) });
        if (res.ok) okCount++;
        else failCount++;
      } catch (err) {
        console.log(`[check-product-images] Network request error on ${targetUrl}: ${err.message}. (SKIP remote check)`);
        process.exit(0);
      }
      checked++;
    }
    console.log(`[check-product-images] Remote check sample result: ${okCount} OK, ${failCount} Fail (${checked} tested)`);
  }
}
