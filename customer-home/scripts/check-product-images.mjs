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
  console.log(`[check-product-images] Mode: ${isFix ? "--fix (매핑 제안 기록)" : "dry-run (검사 전용)"}`);
  console.log(`[check-product-images] Public asset root: ${publicDir}`);
}
