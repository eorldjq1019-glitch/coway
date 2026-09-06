import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  getManifestThumbForCategory,
  getProductImageFallbackUrl,
  getApplianceForCategory,
} from "../../shared/productImageFallback.js";

export {
  getManifestThumbForCategory,
  getProductImageFallbackUrl,
  getApplianceForCategory,
};

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicStorageDir = path.resolve(__dirname, "../../client/public/manus-storage");

export function hasLocalManusStorageFile(imagePath?: string): boolean {
  if (!imagePath) return false;
  const fileName = imagePath.replace(/^\/?manus-storage\//, "");
  return (
    fs.existsSync(path.join(publicStorageDir, fileName)) ||
    fs.existsSync(path.join(process.cwd(), "client", "public", "manus-storage", fileName))
  );
}

export function normalizeProductImage<
  T extends { image?: string; category?: string; id?: string; imageFallback?: boolean }
>(product: T): T {
  if (!product) return product;
  const image = product.image || "";
  if (image.startsWith("/manus-storage/")) {
    if (!hasLocalManusStorageFile(image)) {
      const categoryOrId = product.category || product.id;
      const thumb = getManifestThumbForCategory(categoryOrId);
      if (thumb) {
        return {
          ...product,
          image: thumb,
        };
      } else {
        return {
          ...product,
          imageFallback: true,
        };
      }
    }
  }
  return product;
}
