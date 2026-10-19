import sharp from "sharp";

export interface SpecItem { label: string; value: string; }
export interface ImagePlanItem { index: number; sourceUrl: string; key: string; }
export interface ProductPlan { productId: string; prdno?: string | number; collectedAt?: string; images: ImagePlanItem[]; specsTable: SpecItem[]; }
export interface MatchedProductInput { prdno?: string | number; url?: string; officialName?: string; officialModels?: string[]; matchedBy?: string; specsTable?: Array<{ label?: string; value?: string } | null | undefined>; detailImages?: string[]; detailImagesMobile?: string[]; mainImage?: string; collectedAt?: string; }
export interface ProcessImageDeps { head: (key: string) => Promise<boolean>; fetch: (url: string) => Promise<{ status: number; ok?: boolean; arrayBuffer: () => Promise<ArrayBuffer> }>; put: (key: string, buffer: Buffer, contentType: string) => Promise<void>; publicUrl: string; transform?: (buf: Buffer) => Promise<Buffer>; }
export interface ProcessImageResult { ok: boolean; url?: string; reason?: string; index?: number; key?: string; }
export interface ApplyProductDeps {
  updateProduct: (
    productId: string,
    data: {
      detailImages: string[];
      detailImagesMobile: string[];
      specsTable: SpecItem[];
      detailSource: { prdno?: string | number; collectedAt?: string; appliedAt: string; };
    },
  ) => Promise<void>;
  appliedAt?: string;
  dropMissing?: boolean;
  clearEmpty?: boolean;
}
export interface ApplyProductOptions {
  dropMissing?: boolean;
  clearEmpty?: boolean;
}
export interface ApplyProductResult {
  updated: boolean;
  skipped?: boolean;
  missingCount: number;
  "본사에 없음"?: number;
  reasons: Record<string, number>;
  detailImages?: string[];
  detailImagesMobile?: string[];
}

export function isMissingReason(reason?: string): boolean {
  return reason === "HTTP_403" || reason === "HTTP_404" || reason === "HTTP_410" || reason === "본사에 없음";
}

export function validateR2Config(env: Record<string, string | undefined> = process.env): {
  accountId: string; accessKeyId: string; secretAccessKey: string; bucket: string; publicUrl: string;
} {
  const accountId = env.R2_ACCOUNT_ID, accessKeyId = env.R2_ACCESS_KEY_ID;
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY, bucket = env.R2_BUCKET_NAME || "coway-assets", publicUrl = env.R2_PUBLIC_URL;
  if (!accountId || !accessKeyId || !secretAccessKey || !publicUrl) {
    const missing: string[] = [];
    if (!accountId) missing.push("R2_ACCOUNT_ID");
    if (!accessKeyId) missing.push("R2_ACCESS_KEY_ID");
    if (!secretAccessKey) missing.push("R2_SECRET_ACCESS_KEY");
    if (!publicUrl) missing.push("R2_PUBLIC_URL");
    throw new Error(`R2_CONFIG_MISSING: ${missing.join(", ")}`);
  }
  return { accountId, accessKeyId, secretAccessKey, bucket, publicUrl: publicUrl.replace(/\/+$/, "") };
}

export function planProduct(productId: string, matched: MatchedProductInput, meta?: { collectedAt?: string }): ProductPlan {
  const filterUrls = (urls?: string[]) => {
    const seen = new Set<string>(), unique: string[] = [];
    for (const u of urls || []) { if (typeof u === "string" && u.startsWith("https://") && !seen.has(u)) { seen.add(u); unique.push(u); } }
    return unique;
  };
  const pcImages: ImagePlanItem[] = filterUrls(matched?.detailImages).slice(0, 80).map((sourceUrl, index) => ({
    index, sourceUrl, key: `products-detail/${productId}/pc/${String(index + 1).padStart(2, "0")}.webp`,
  }));
  const mobileImages: ImagePlanItem[] = filterUrls(matched?.detailImagesMobile).slice(0, 80).map((sourceUrl, index) => ({
    index: pcImages.length + index, sourceUrl, key: `products-detail/${productId}/m/${String(index + 1).padStart(2, "0")}.webp`,
  }));
  const specsTable: SpecItem[] = [];
  for (const item of matched?.specsTable || []) {
    if (!item) continue;
    const l = (typeof item.label === "string" ? item.label : "").trim(), v = (typeof item.value === "string" ? item.value : (item.value != null ? String(item.value) : "")).trim();
    if (l && v) { specsTable.push({ label: l.slice(0, 40), value: v.slice(0, 200) }); if (specsTable.length >= 60) break; }
  }
  return { productId, prdno: matched?.prdno != null ? matched.prdno : undefined, collectedAt: meta?.collectedAt ?? matched?.collectedAt, images: [...pcImages, ...mobileImages], specsTable };
}

export async function processImage(item: { sourceUrl: string; key: string; index?: number }, deps: ProcessImageDeps): Promise<ProcessImageResult> {
  const targetUrl = `${deps.publicUrl.replace(/\/+$/, "")}/${item.key}`;
  if (await deps.head(item.key)) return { ok: true, url: targetUrl, index: item.index, key: item.key };
  const res = await deps.fetch(item.sourceUrl);
  if (res.status !== 200 || res.ok === false) return { ok: false, reason: `HTTP_${res.status}`, index: item.index, key: item.key };
  try {
    const rawBuf = Buffer.from(await res.arrayBuffer());
    const buffer = deps.transform ? await deps.transform(rawBuf) : await sharp(rawBuf).resize({ width: 1200, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
    await deps.put(item.key, buffer, "image/webp");
    return { ok: true, url: targetUrl, index: item.index, key: item.key };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : String(err), index: item.index, key: item.key };
  }
}

export async function applyProduct(
  plan: ProductPlan,
  results: ProcessImageResult[],
  deps: ApplyProductDeps,
  options?: ApplyProductOptions,
): Promise<ApplyProductResult> {
  const dropMissing = Boolean(options?.dropMissing ?? deps.dropMissing);
  const clearEmpty = Boolean(options?.clearEmpty ?? deps.clearEmpty);
  const sorted = [...results];
  if (sorted.some(r => typeof r.index === "number")) sorted.sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  const failed = sorted.filter(r => !r.ok);
  const fatalErrors = failed.filter(r => !dropMissing || !isMissingReason(r.reason));
  if (fatalErrors.length > 0) throw new Error(`APPLY_PRODUCT_FAILED: ${fatalErrors.length} images failed for ${plan.productId}`);

  const missingCount = failed.filter(r => isMissingReason(r.reason)).length;
  const reasons: Record<string, number> = {};
  if (missingCount > 0) reasons["본사에 없음"] = missingCount;

  const valid = sorted.filter((r): r is ProcessImageResult & { url: string; key: string } => Boolean(r && r.ok && r.url && r.key));
  const validMap = new Map<string, ProcessImageResult & { url: string; key: string }>();
  for (const v of valid) validMap.set(v.key, v);

  let detailImages: string[] = [], detailImagesMobile: string[] = [];
  const planKeys = new Set(plan.images.map(img => img.key));

  if (!dropMissing) {
    detailImages = valid.filter(r => r.key.includes("/pc/") || (!r.key.includes("/m/") && !r.key.includes("/pc/"))).map(r => r.url);
    detailImagesMobile = valid.filter(r => r.key.includes("/m/")).map(r => r.url);
  } else {
    const nums: string[] = [];
    for (const img of plan.images) {
      const m = /\/(pc|m)\/(\d+)\.webp$/.exec(img.key);
      if (m && !nums.includes(m[2])) nums.push(m[2]);
    }
    nums.sort((a, b) => parseInt(a, 10) - parseInt(b, 10));

    if (nums.length === 0) {
      detailImages = valid.filter(r => r.key.includes("/pc/") || (!r.key.includes("/m/") && !r.key.includes("/pc/"))).map(r => r.url);
      detailImagesMobile = valid.filter(r => r.key.includes("/m/")).map(r => r.url);
    } else {
      for (const num of nums) {
        const pcKey = `products-detail/${plan.productId}/pc/${num}.webp`;
        const mKey = `products-detail/${plan.productId}/m/${num}.webp`;
        const pcPlanned = planKeys.has(pcKey), mPlanned = planKeys.has(mKey);
        const pcValid = validMap.get(pcKey), mValid = validMap.get(mKey);

        if (pcPlanned && mPlanned) {
          if (pcValid && mValid) { detailImages.push(pcValid.url); detailImagesMobile.push(mValid.url); }
          else if (pcValid && !mValid) { detailImages.push(pcValid.url); detailImagesMobile.push(pcValid.url); }
          else if (!pcValid && mValid) { detailImages.push(mValid.url); detailImagesMobile.push(mValid.url); }
        } else if (pcPlanned && !mPlanned) {
          if (pcValid) detailImages.push(pcValid.url);
        } else if (!pcPlanned && mPlanned) {
          if (mValid) detailImagesMobile.push(mValid.url);
        }
      }
    }
  }

  if (detailImages.length === 0 && detailImagesMobile.length === 0 && !clearEmpty) {
    return {
      updated: false,
      skipped: true,
      missingCount,
      "본사에 없음": missingCount,
      reasons,
      detailImages: [],
      detailImagesMobile: [],
    };
  }

  const appliedAt = deps.appliedAt || new Date().toISOString();
  await deps.updateProduct(plan.productId, {
    detailImages,
    detailImagesMobile,
    specsTable: plan.specsTable,
    detailSource: {
      prdno: plan.prdno != null ? plan.prdno : "",
      collectedAt: plan.collectedAt || "",
      appliedAt,
    },
  });
  return {
    updated: true,
    skipped: false,
    missingCount,
    "본사에 없음": missingCount,
    reasons,
    detailImages,
    detailImagesMobile,
  };
}
