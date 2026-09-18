import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { ENV } from "../_core/env.js";
import { getCategoryLabel } from "../../shared/categoryLabels.js";
import { toColorSlug } from "../../shared/productImageSlug.js";
import { assertSeedTarget } from "./catalogSeedGuard.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export interface SeedManifestOptions {
  dryRun?: boolean; project?: string; existingProducts?: any[];
  manifestPath?: string; firestore?: any; hasCredentials?: boolean;
  emulatorHost?: string; allowProd?: boolean;
}

interface ProductSummary {
  id: string; name: string; category?: string; model?: string;
  variants?: any[]; manifestSha1?: string;
}

export interface SeedManifestResult {
  success: boolean; dryRun: boolean; existingSource: "firestore" | "fallback";
  newCount: number; updatedCount: number; skippedCount: number; totalVariants: number;
  verifiedCount?: { total: number; manifest: number };
  details: {
    newProducts: ProductSummary[]; updatedProducts: ProductSummary[];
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
  return (s ?? "").replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
}

function isModelMatch(existing: any, modelCodes: string[]): boolean {
  const existingCodes = [existing.model, existing.manufacturerModelNumber, ...(existing.modelCodes ?? [])].map(norm).filter(Boolean);
  const targetCodes = modelCodes.map(norm).filter(Boolean);
  return existingCodes.some((ec) => targetCodes.some((tc) => ec === tc || ec.startsWith(tc) || tc.startsWith(ec)));
}

function computeSha1(data: string): string {
  return crypto.createHash("sha1").update(data).digest("hex");
}

export function hasWorkingCredentials(): boolean {
  try {
    const raw = ENV.firebaseServiceAccountJson || ENV.firebaseServiceAccountKey;
    if (!raw) return false;
    const sa = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!sa.private_key || !sa.client_email) return false;
    crypto.createPrivateKey(sa.private_key);
    return true;
  } catch { return false; }
}

export async function seedCatalogFromManifest(options: SeedManifestOptions = {}): Promise<SeedManifestResult> {
  const dryRun = options.dryRun !== false;
  // 주의: options.hasCredentials를 지정하지 않으면 실제 DB를 조회하므로, 테스트에서는 hasCredentials: false 또는 firestore 목 주입 필수
  const hasCreds = options.hasCredentials ?? hasWorkingCredentials();
  if (!dryRun && !hasCreds) {
    throw new Error("CATALOG_SEED_NO_CREDENTIALS: FIREBASE_SERVICE_ACCOUNT_JSON or FIREBASE_SERVICE_ACCOUNT_KEY is required for --apply mode.");
  }

  let existing = options.existingProducts;
  let existingSource: "firestore" | "fallback" = "fallback";

  if (existing) {
    existingSource = "firestore";
  } else if (hasCreds) {
    const fsClient = options.firestore ?? (await import("../_core/firestore.js")).firestore;
    try {
      const snap = await fsClient.collection("products").get();
      existing = snap.docs.map((d: any) => ({ id: d.id, ...d.data() }));
      existingSource = "firestore";
    } catch (err) {
      if (!dryRun) throw new Error(`[catalogSeedFromManifest] Failed to read existing products: ${err instanceof Error ? err.message : String(err)}`);
      console.warn("[catalogSeedFromManifest] Firestore read failed in dry-run, falling back to default:", err);
      existing = [...DEFAULT_EXISTING_PRODUCTS];
      existingSource = "fallback";
    }
  } else {
    existing = [...DEFAULT_EXISTING_PRODUCTS];
    existingSource = "fallback";
  }
  if (!existing || existing.length === 0) existing = [...DEFAULT_EXISTING_PRODUCTS];

  const manifestFile = options.manifestPath || path.resolve(__dirname, "../../shared/productImageManifest.json");
  const rawData = JSON.parse(fs.readFileSync(manifestFile, "utf-8"));
  const baseUrl = rawData.baseUrl || "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev";

  const newProducts: any[] = [], updatedProducts: any[] = [], skippedProducts: any[] = [];
  let totalVariants = 0;

  for (const [catSlug, cat] of Object.entries(rawData.categories || {}) as [string, any][]) {
    const categoryLabel = getCategoryLabel(catSlug);
    (cat.products || []).forEach((p: any, idx: number) => {
      const pDir = p.images?.[0]?.full?.split("/")[2] || "";
      const docId = `mf-${p.id || pDir}`;
      const modelCodes: string[] = p.modelCodes || [];
      const nonBgImages = (p.images || []).filter((img: any) => !img.full?.includes("_bg") && !img.thumb?.includes("_bg"));
      totalVariants += nonBgImages.length;

      const variants = nonBgImages.map((img: any) => ({
        id: `${img.modelCode}-${toColorSlug(img.colorName, img.colorCode)}`,
        modelCode: img.modelCode, colorName: img.colorName,
        imageUrl: `${baseUrl}/${img.full}`, thumbUrl: `${baseUrl}/${img.thumb}`,
      }));

      const manifestSha1 = computeSha1(JSON.stringify({ id: docId, modelCodes, variants }));
      const matched = existing.find((e: any) => e.id === docId) || existing.find((e: any) => isModelMatch(e, modelCodes));

      if (matched) {
        if (matched.manifestSha1 === manifestSha1 && (matched.variants?.length || 0) === variants.length) {
          skippedProducts.push({ id: matched.id, name: matched.name });
        } else {
          updatedProducts.push({
            id: matched.id, name: matched.name, category: matched.category, model: matched.model || modelCodes[0] || "",
            patch: {
              variants, manifestSha1, source: "manifest",
              image: matched.image && !matched.image.includes("manus-storage") ? matched.image : `${baseUrl}/${nonBgImages[0]?.thumb || ""}`,
              updatedAt: new Date(),
            },
          });
        }
      } else {
        newProducts.push({
          id: docId, name: p.displayName || p.name, category: categoryLabel, model: modelCodes[0] || "",
          image: `${baseUrl}/${nonBgImages[0]?.thumb || ""}`, variants,
          monthlyFee: null, visible: true, sortOrder: idx, source: "manifest", manifestSha1,
          createdAt: new Date(), updatedAt: new Date(),
        });
      }
    });
  }

  let verifiedCount: { total: number; manifest: number } | undefined;

  if (!dryRun) {
    assertSeedTarget(options);
    const fsClient = options.firestore ?? (await import("../_core/firestore.js")).firestore;
    const { invalidateCatalogCache } = await import("./catalogCache.js");
    const ops: Array<{ type: "set" | "update"; ref: any; data: any }> = [
      ...newProducts.map((p) => ({ type: "set" as const, ref: fsClient.collection("products").doc(p.id), data: p })),
      ...updatedProducts.map((p) => ({ type: "update" as const, ref: fsClient.collection("products").doc(p.id), data: p.patch })),
    ];

    const BATCH_SIZE = 300;
    for (let i = 0; i < ops.length; i += BATCH_SIZE) {
      const batch = fsClient.batch();
      for (const op of ops.slice(i, i + BATCH_SIZE)) {
        if (op.type === "set") batch.set(op.ref, op.data);
        else batch.update(op.ref, op.data);
      }
      await batch.commit();
    }

    try { await invalidateCatalogCache(); }
    catch (cErr) { console.warn("[catalogSeedFromManifest] Warning: cache invalidation failed:", cErr); }

    const verifySnap = await fsClient.collection("products").get();
    const manifestDocs = verifySnap.docs.filter((d: any) => d.data()?.source === "manifest");
    const expectedManifestIds = new Set([
      ...existing.filter((e: any) => e.source === "manifest").map((e: any) => e.id),
      ...newProducts.map((p) => p.id),
      ...updatedProducts.map((p) => p.id),
    ]);
    const expectedCount = expectedManifestIds.size;

    if (manifestDocs.length !== expectedCount) {
      throw new Error(`[catalogSeedFromManifest] Verification failed: expected ${expectedCount} manifest products, found ${manifestDocs.length}`);
    }

    verifiedCount = { total: verifySnap.size ?? verifySnap.docs.length, manifest: manifestDocs.length };
  }

  return {
    success: true, dryRun, existingSource,
    newCount: newProducts.length, updatedCount: updatedProducts.length, skippedCount: skippedProducts.length, totalVariants, verifiedCount,
    details: {
      newProducts: newProducts.map((p) => ({ id: p.id, name: p.name, category: p.category, model: p.model, variants: p.variants, manifestSha1: p.manifestSha1 })),
      updatedProducts: updatedProducts.map((p) => ({ id: p.id, name: p.name, category: p.category, model: p.model, variants: p.patch.variants, manifestSha1: p.patch.manifestSha1 })),
      skippedProducts,
    },
  };
}
