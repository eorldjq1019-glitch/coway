import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { getCategoryLabel } from "../../shared/categoryLabels.js";
import { toColorSlug } from "../../shared/productImageSlug.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export interface SeedManifestOptions {
  dryRun?: boolean;
  project?: string;
  existingProducts?: any[];
  manifestPath?: string;
}

export interface SeedManifestResult {
  success: boolean;
  dryRun: boolean;
  newCount: number;
  updatedCount: number;
  skippedCount: number;
  totalVariants: number;
  details: {
    newProducts: Array<{ id: string; name: string; category: string; model: string }>;
    updatedProducts: Array<{ id: string; name: string; category: string; model: string }>;
    skippedProducts: Array<{ id: string; name: string }>;
  };
}

export const DEFAULT_EXISTING_PRODUCTS = [
  { id: "water-purifier", name: "아이콘 정수기 2", model: "CHP-7211N_V2", manufacturerModelNumber: "CHP-7211N", category: "정수기", monthlyFee: 24900 },
  { id: "air-purifier", name: "노블 공기청정기2", model: "AP-4025D", manufacturerModelNumber: "AP-2021A", category: "공기청정기", monthlyFee: 18900 },
  { id: "bidet", name: "더블케어 비데 플러스", model: "BAS38-C", manufacturerModelNumber: "BAS38-A", category: "비데", monthlyFee: 14900 },
  { id: "matrix", name: "BEREX 스마트 매트리스", model: "CMQ-AS04", manufacturerModelNumber: "SM-Q01", category: "매트리스", monthlyFee: 38900 },
  { id: "induction", name: "W 인덕션 프로", model: "CIP-31WGS", manufacturerModelNumber: "CIR-F301", category: "인덕션", monthlyFee: 29900 },
  { id: "water-softener", name: "연수기_BB15-A", model: "BB15-A", manufacturerModelNumber: "BB-15A", category: "연수기", monthlyFee: 16900 },
  { id: "air-dresser", name: "사계절 의류청정기 더블케어", model: "FAD-01S", manufacturerModelNumber: "FAD-01S", category: "의류청정기", monthlyFee: 33900 },
  { id: "dehumidifier", name: "노블 제습기", model: "AD-1221E", manufacturerModelNumber: "AD-1615A", category: "제습기", monthlyFee: 12900 },
  { id: "massage-chair", name: "BEREX 안마의자 마인 플러스", model: "MC-B02", manufacturerModelNumber: "MC-B01", category: "안마의자", monthlyFee: 45900 },
];

function norm(s?: string | null): string {
  return (s || "").replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
}

function isModelMatch(existing: any, modelCodes: string[]): boolean {
  const existingCodes = [existing.model, existing.manufacturerModelNumber, ...(existing.modelCodes || [])]
    .map(norm)
    .filter(Boolean);
  const targetCodes = modelCodes.map(norm).filter(Boolean);
  return existingCodes.some((ec) =>
    targetCodes.some((tc) => ec === tc || ec.startsWith(tc) || tc.startsWith(ec))
  );
}

function computeSha1(data: string): string {
  return crypto.createHash("sha1").update(data).digest("hex");
}

import { ENV } from "../_core/env.js";

function hasWorkingCredentials(): boolean {
  try {
    const raw = ENV.firebaseServiceAccountJson || ENV.firebaseServiceAccountKey;
    if (!raw) return false;
    const sa = JSON.parse(raw);
    if (!sa.private_key || !sa.client_email) return false;
    crypto.createPrivateKey(sa.private_key);
    return true;
  } catch (err) {
    return false;
  }
}

export async function seedCatalogFromManifest(options: SeedManifestOptions = {}): Promise<SeedManifestResult> {
  const dryRun = options.dryRun !== false;
  const manifestFile = options.manifestPath || path.resolve(__dirname, "../../shared/productImageManifest.json");
  const rawData = JSON.parse(fs.readFileSync(manifestFile, "utf-8"));
  const baseUrl = rawData.baseUrl || "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev";

  let existing = options.existingProducts;
  if (!existing && hasWorkingCredentials()) {
    try {
      const { firestore } = await import("../_core/firestore.js");
      const snap = await firestore.collection("products").get().catch(() => null);
      if (snap && !snap.empty) {
        existing = snap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
      }
    } catch (err) {
      void err;
    }
  }
  if (!existing || existing.length === 0) {
    existing = [...DEFAULT_EXISTING_PRODUCTS];
  }

  const newProducts: any[] = [];
  const updatedProducts: any[] = [];
  const skippedProducts: any[] = [];
  let totalVariants = 0;

  for (const [catSlug, cat] of Object.entries(rawData.categories || {}) as [string, any][]) {
    const categoryLabel = getCategoryLabel(catSlug);
    const products = cat.products || [];

    products.forEach((p: any, idx: number) => {
      const pDir = p.images?.[0]?.full?.split("/")[2] || "";
      const docId = `mf-${p.id || pDir}`;
      const modelCodes: string[] = p.modelCodes || [];
      const nonBgImages = (p.images || []).filter(
        (img: any) => !img.full?.includes("_bg") && !img.thumb?.includes("_bg")
      );
      totalVariants += nonBgImages.length;

      const variants = nonBgImages.map((img: any) => ({
        id: `${img.modelCode}-${toColorSlug(img.colorName, img.colorCode)}`,
        modelCode: img.modelCode,
        colorName: img.colorName,
        imageUrl: `${baseUrl}/${img.full}`,
        thumbUrl: `${baseUrl}/${img.thumb}`,
      }));

      const manifestSha1 = computeSha1(JSON.stringify({ id: docId, modelCodes, variants }));
      const matched = existing.find((e: any) => e.id === docId) || existing.find((e: any) => isModelMatch(e, modelCodes));

      if (matched) {
        if (matched.manifestSha1 === manifestSha1 && (matched.variants?.length || 0) === variants.length) {
          skippedProducts.push({ id: matched.id, name: matched.name });
        } else {
          updatedProducts.push({
            id: matched.id,
            name: matched.name,
            category: matched.category,
            model: matched.model || modelCodes[0] || "",
            patch: {
              variants,
              manifestSha1,
              source: "manifest",
              image: matched.image && !matched.image.includes("manus-storage") ? matched.image : `${baseUrl}/${nonBgImages[0]?.thumb || ""}`,
              updatedAt: new Date(),
            },
          });
        }
      } else {
        newProducts.push({
          id: docId,
          name: p.displayName || p.name,
          category: categoryLabel,
          model: modelCodes[0] || "",
          image: `${baseUrl}/${nonBgImages[0]?.thumb || ""}`,
          variants,
          monthlyFee: null,
          visible: true,
          sortOrder: idx,
          source: "manifest",
          manifestSha1,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
    });
  }

  if (!dryRun && hasWorkingCredentials()) {
    const { firestore } = await import("../_core/firestore.js");
    const { invalidateCatalogCache } = await import("./catalogCache.js");
    const batch = firestore.batch();
    for (const item of newProducts) {
      batch.set(firestore.collection("products").doc(item.id), item);
    }
    for (const item of updatedProducts) {
      batch.update(firestore.collection("products").doc(item.id), item.patch);
    }
    await batch.commit();
    await invalidateCatalogCache();
  }

  return {
    success: true,
    dryRun,
    newCount: newProducts.length,
    updatedCount: updatedProducts.length,
    skippedCount: skippedProducts.length,
    totalVariants,
    details: {
      newProducts: newProducts.map((p) => ({
        id: p.id, name: p.name, category: p.category, model: p.model,
        variants: p.variants, manifestSha1: p.manifestSha1,
      })),
      updatedProducts: updatedProducts.map((p) => ({
        id: p.id, name: p.name, category: p.category, model: p.model,
        variants: p.patch.variants, manifestSha1: p.patch.manifestSha1,
      })),
      skippedProducts,
    },
  };
}
