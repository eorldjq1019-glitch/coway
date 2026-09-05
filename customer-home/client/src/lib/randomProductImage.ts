import { CATEGORY_TO_APPLIANCE } from "./applianceCategoryMap";

export interface ManifestImageItem {
  modelCode: string;
  colorName: string;
  colorCode?: string | null;
  prdno?: string | null;
  full: string;
  thumb: string;
  sha1: string;
  productName: string;
  subtype?: string | null;
  category: string;
}

export interface PickProductImageOptions {
  exclude?: string[];
  preferColor?: string;
  size?: "full" | "thumb";
  seed?: string | number;
  modelCode?: string;
}

interface CategoryData {
  products: Array<{
    name: string;
    subtype: string | null;
    modelCodes: string[];
    images: Array<{
      modelCode: string;
      colorName: string;
      colorCode?: string | null;
      prdno?: string | null;
      full: string;
      thumb: string;
      sha1: string;
    }>;
  }>;
}

const categoryLoaders: Record<string, () => Promise<{ default: CategoryData } | CategoryData>> = {
  purifier: () => import("../../../shared/productImageManifest/purifier.json"),
  air: () => import("../../../shared/productImageManifest/air.json"),
  mattress: () => import("../../../shared/productImageManifest/mattress.json"),
  bidet: () => import("../../../shared/productImageManifest/bidet.json"),
  "massage-bed": () => import("../../../shared/productImageManifest/massage-bed.json"),
  massage: () => import("../../../shared/productImageManifest/massage.json"),
  aircon: () => import("../../../shared/productImageManifest/aircon.json"),
  softener: () => import("../../../shared/productImageManifest/softener.json"),
  "food-waste": () => import("../../../shared/productImageManifest/food-waste.json"),
  style: () => import("../../../shared/productImageManifest/style.json"),
  onebody: () => import("../../../shared/productImageManifest/onebody.json"),
  induction: () => import("../../../shared/productImageManifest/induction.json"),
  dehumidifier: () => import("../../../shared/productImageManifest/dehumidifier.json"),
  humidifier: () => import("../../../shared/productImageManifest/humidifier.json"),
  "bed-frame": () => import("../../../shared/productImageManifest/bed-frame.json"),
};

const categoryCache = new Map<string, CategoryData>();

try {
  if (typeof process !== "undefined" && (process.env?.VITEST || process.env?.NODE_ENV === "test")) {
    const raw = require("../../../shared/productImageManifest.json");
    for (const [k, v] of Object.entries((raw as any).categories || {})) {
      categoryCache.set(k, v as CategoryData);
    }
  }
} catch {}

if (typeof window !== "undefined") {
  loadCategoryManifest("purifier");
}

export async function loadCategoryManifest(categoryOrAppliance: string): Promise<CategoryData | null> {
  const slug = CATEGORY_TO_APPLIANCE[categoryOrAppliance] || categoryOrAppliance;
  if (!slug) return null;
  if (categoryCache.has(slug)) return categoryCache.get(slug)!;
  const loader = categoryLoaders[slug];
  if (!loader) return null;
  try {
    const mod = await loader();
    const data = ((mod as any).default ?? mod) as CategoryData;
    categoryCache.set(slug, data);
    return data;
  } catch {
    return null;
  }
}

export function getCategoryPool(categoryOrAppliance: string): ManifestImageItem[] {
  if (!categoryOrAppliance) return [];
  const slug = CATEGORY_TO_APPLIANCE[categoryOrAppliance] || categoryOrAppliance;
  if (!categoryCache.has(slug) && categoryLoaders[slug]) {
    loadCategoryManifest(slug);
  }
  const categoryData = categoryCache.get(slug);
  if (!categoryData?.products) return [];

  const pool: ManifestImageItem[] = [];
  for (const prod of categoryData.products) {
    for (const img of prod.images) {
      pool.push({
        ...img,
        productName: prod.name,
        subtype: prod.subtype,
        category: slug,
      });
    }
  }
  return pool;
}

function hashSeed(seedStr: string, salt: string): number {
  const combined = `${seedStr}:${salt}`;
  let hash = 5381;
  for (let i = 0; i < combined.length; i++) {
    hash = ((hash << 5) + hash) + combined.charCodeAt(i);
    hash = hash & hash;
  }
  return Math.abs(hash);
}

export function pickProductImage(
  appliance: string,
  opts?: PickProductImageOptions
): ManifestImageItem | null {
  const pool = getCategoryPool(appliance);
  if (pool.length === 0) return null;

  let candidates = pool;

  if (opts?.modelCode) {
    const target = opts.modelCode.trim().toUpperCase();
    const matched = candidates.filter((item) =>
      item.modelCode.toUpperCase().includes(target) || target.includes(item.modelCode.toUpperCase())
    );
    if (matched.length > 0) candidates = matched;
  }

  if (opts?.preferColor) {
    const targetColor = opts.preferColor.trim();
    const matchedColor = candidates.filter((item) => item.colorName.includes(targetColor));
    if (matchedColor.length > 0) candidates = matchedColor;
  }

  if (opts?.exclude && opts.exclude.length > 0) {
    const excludeSet = new Set(opts.exclude);
    const filtered = candidates.filter(
      (item) => !excludeSet.has(item.full) && !excludeSet.has(item.thumb)
    );
    if (filtered.length === 0) return null;
    candidates = filtered;
  }

  let seed = opts?.seed !== undefined ? String(opts.seed) : "";
  if (!seed && typeof window !== "undefined" && window.sessionStorage) {
    try {
      seed = window.sessionStorage.getItem("coway.imgSeed") || "";
      if (!seed) {
        seed = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        window.sessionStorage.setItem("coway.imgSeed", seed);
      }
    } catch {
      seed = "coway-session-fallback";
    }
  }
  if (!seed) seed = "coway-default-seed";

  const salt = `${appliance}-${opts?.modelCode || ""}-${opts?.preferColor || ""}`;
  const idx = hashSeed(seed, salt) % candidates.length;
  return candidates[idx] ?? null;
}

export function pickRandomProductImages(
  appliance: string,
  count: number,
  opts?: PickProductImageOptions
): ManifestImageItem[] {
  const items: ManifestImageItem[] = [];
  const excludes = [...(opts?.exclude || [])];

  for (let i = 0; i < count; i++) {
    const item = pickProductImage(appliance, {
      ...opts,
      exclude: excludes,
      seed: `${opts?.seed ?? "multi"}-${i}`,
    });
    if (!item) break;
    items.push(item);
    excludes.push(item.full, item.thumb);
  }
  return items;
}
