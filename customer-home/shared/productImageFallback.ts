import rawCategoryMap from "./applianceCategoryMap.json";
import rawManifest from "./productImageManifest.json";

export const KNOWN_MANUS_STORAGE_FILES = new Set([
  "air-purifier_7015fd9d.png",
  "bathroom-water-softener-composited_ed701cbd.webp",
  "bidet_7d051871.png",
  "coway-living-expanded_24f70988.jpg",
  "dehumidifier_a4afb4d0.png",
  "induction_5a4af1a7.png",
  "kitchen-water-purifier-composited_25dd5814.webp",
  "massage-chair_f201ba04.png",
  "mattress_93b7e058.png",
  "rental-bedroom_2f55b638.jpg",
  "rental-entry_407351a2.jpg",
  "rental-exterior_bb502fb8.jpg",
  "style-care_d58792b6.png",
  "water-purifier_5bcf60f9.png",
  "water-softener_07fccdf4.png",
]);

export function hasLocalManusStorageFile(imagePath?: string): boolean {
  if (!imagePath) return false;
  const fileName = imagePath.replace(/^\/?manus-storage\//, "");
  return KNOWN_MANUS_STORAGE_FILES.has(fileName);
}

const CATEGORY_TO_APPLIANCE: Record<string, string> =
  (rawCategoryMap as { categoryToAppliance?: Record<string, string> }).categoryToAppliance || {};

const EXTRA_SLUG_MAP: Record<string, string> = {
  "air-purifier": "air",
  "massage-chair": "massage",
  "water-purifier": "purifier",
  "water-softener": "softener",
  "style-care": "style",
};

export function getApplianceForCategory(categoryOrId?: string): string {
  if (!categoryOrId) return "purifier";
  const clean = categoryOrId.trim();
  if (EXTRA_SLUG_MAP[clean]) return EXTRA_SLUG_MAP[clean];
  if (CATEGORY_TO_APPLIANCE[clean]) return CATEGORY_TO_APPLIANCE[clean];
  return clean;
}

export interface ManifestCategory {
  products?: Array<{
    images?: Array<{
      thumb?: string;
      full?: string;
      [key: string]: any;
    }>;
  }>;
}

export interface ProductImageManifest {
  baseUrl?: string;
  categories?: Record<string, ManifestCategory>;
}

const manifest = rawManifest as ProductImageManifest;
export const MANIFEST_BASE_URL =
  manifest.baseUrl || "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev";

export function getManifestThumbForCategory(categoryOrId?: string): string | null {
  const slug = getApplianceForCategory(categoryOrId);
  const cat = manifest.categories?.[slug];
  if (!cat || !cat.products) return null;

  for (const prod of cat.products) {
    if (!prod.images) continue;
    for (const img of prod.images) {
      if (img.thumb && !img.thumb.includes("_bg")) {
        return `${MANIFEST_BASE_URL}/${img.thumb}`;
      }
    }
  }
  return null;
}

export function getProductImageFallbackUrl(categoryOrId?: string): string | null {
  return getManifestThumbForCategory(categoryOrId);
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
