import sharp from "sharp";

export interface SpecItem { label: string; value: string; }
export interface ImagePlanItem { index: number; sourceUrl: string; key: string; }
export interface ProductPlan {
  productId: string; prdno?: string | number; collectedAt?: string;
  images: ImagePlanItem[]; specsTable: SpecItem[];
}
export interface MatchedProductInput {
  prdno?: string | number; url?: string; officialName?: string; officialModels?: string[];
  matchedBy?: string; specsTable?: Array<{ label?: string; value?: string } | null | undefined>;
  detailImages?: string[]; detailImagesMobile?: string[]; mainImage?: string; collectedAt?: string;
}
export interface ProcessImageDeps {
  head: (key: string) => Promise<boolean>;
  fetch: (url: string) => Promise<{ status: number; ok?: boolean; arrayBuffer: () => Promise<ArrayBuffer> }>;
  put: (key: string, buffer: Buffer, contentType: string) => Promise<void>;
  publicUrl: string; transform?: (buf: Buffer) => Promise<Buffer>;
}
export interface ProcessImageResult {
  ok: boolean; url?: string; reason?: string; index?: number; key?: string;
}
export interface ApplyProductDeps {
  updateProduct: (
    productId: string,
    data: {
      detailImages: string[]; detailImagesMobile: string[]; specsTable: SpecItem[];
      detailSource: { prdno?: string | number; collectedAt?: string; appliedAt: string; };
    },
  ) => Promise<void>;
  appliedAt?: string;
}


export function validateR2Config(env: Record<string, string | undefined> = process.env): {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  publicUrl: string;
} {
  const accountId = env.R2_ACCOUNT_ID;
  const accessKeyId = env.R2_ACCESS_KEY_ID;
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY;
  const bucket = env.R2_BUCKET_NAME || "coway-assets";
  const publicUrl = env.R2_PUBLIC_URL;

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

export function planProduct(
  productId: string,
  matched: MatchedProductInput,
  meta?: { collectedAt?: string },
): ProductPlan {
  const seenPc = new Set<string>();
  const uniquePc: string[] = [];
  for (const rawUrl of matched?.detailImages || []) {
    if (typeof rawUrl === "string" && rawUrl.startsWith("https://") && !seenPc.has(rawUrl)) {
      seenPc.add(rawUrl);
      uniquePc.push(rawUrl);
    }
  }

  const seenM = new Set<string>();
  const uniqueMobile: string[] = [];
  for (const rawUrl of matched?.detailImagesMobile || []) {
    if (typeof rawUrl === "string" && rawUrl.startsWith("https://") && !seenM.has(rawUrl)) {
      seenM.add(rawUrl);
      uniqueMobile.push(rawUrl);
    }
  }

  const pcImages: ImagePlanItem[] = uniquePc.slice(0, 80).map((sourceUrl, index) => ({
    index,
    sourceUrl,
    key: `products-detail/${productId}/pc/${String(index + 1).padStart(2, "0")}.webp`,
  }));

  const mobileImages: ImagePlanItem[] = uniqueMobile.slice(0, 80).map((sourceUrl, index) => ({
    index: pcImages.length + index,
    sourceUrl,
    key: `products-detail/${productId}/m/${String(index + 1).padStart(2, "0")}.webp`,
  }));

  const images = [...pcImages, ...mobileImages];

  const specsTable: SpecItem[] = [];
  for (const item of matched?.specsTable || []) {
    if (!item) continue;
    const label = (typeof item.label === "string" ? item.label : "").trim();
    const value = (typeof item.value === "string" ? item.value : (item.value != null ? String(item.value) : "")).trim();
    if (!label || !value) continue;
    specsTable.push({ label: label.slice(0, 40), value: value.slice(0, 200) });
    if (specsTable.length >= 60) break;
  }

  return {
    productId,
    prdno: matched?.prdno != null ? matched.prdno : undefined,
    collectedAt: meta?.collectedAt ?? matched?.collectedAt,
    images,
    specsTable,
  };
}

export async function processImage(
  item: { sourceUrl: string; key: string; index?: number },
  deps: ProcessImageDeps,
): Promise<ProcessImageResult> {
  const cleanPublic = deps.publicUrl.replace(/\/+$/, "");
  const targetUrl = `${cleanPublic}/${item.key}`;

  const exists = await deps.head(item.key);
  if (exists) {
    return { ok: true, url: targetUrl, index: item.index, key: item.key };
  }

  const res = await deps.fetch(item.sourceUrl);
  if (res.status !== 200 || res.ok === false) {
    return { ok: false, reason: `HTTP_${res.status}`, index: item.index, key: item.key };
  }

  try {
    const rawBuf = Buffer.from(await res.arrayBuffer());
    const buffer = deps.transform
      ? await deps.transform(rawBuf)
      : await sharp(rawBuf).resize({ width: 1200, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();

    await deps.put(item.key, buffer, "image/webp");
    return { ok: true, url: targetUrl, index: item.index, key: item.key };
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    return { ok: false, reason, index: item.index, key: item.key };
  }
}

export async function applyProduct(
  plan: ProductPlan,
  results: ProcessImageResult[],
  deps: ApplyProductDeps,
): Promise<void> {
  const sorted = [...results];
  if (sorted.some(r => typeof r.index === "number")) {
    sorted.sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  }
  const failed = sorted.filter(r => !r.ok);
  if (failed.length > 0) {
    throw new Error(`APPLY_PRODUCT_FAILED: ${failed.length} images failed for ${plan.productId}`);
  }
  const valid = sorted.filter((r): r is ProcessImageResult & { url: string; key: string } => Boolean(r && r.ok && r.url && r.key));
  const detailImages = valid
    .filter(r => r.key.includes("/pc/") || (!r.key.includes("/m/") && !r.key.includes("/pc/")))
    .map(r => r.url);
  const detailImagesMobile = valid
    .filter(r => r.key.includes("/m/"))
    .map(r => r.url);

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
}

