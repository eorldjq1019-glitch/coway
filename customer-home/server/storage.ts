import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { ENV, getProcessEnv, isTest } from "./_core/env.js";

/**
 * 📸 Cloudflare R2 Storage Adapter (S3 Compatible)
 * 200-Line Single Responsibility Principle Compliant.
 */

function isProd(): boolean {
  return getProcessEnv().NODE_ENV === "production";
}

function getR2Client(): { client: S3Client; bucket: string; publicUrl: string } | null {
  const env = getProcessEnv();
  const accountId = isTest() ? env.R2_ACCOUNT_ID : (env.R2_ACCOUNT_ID ?? ENV.r2AccountId);
  const accessKeyId = isTest() ? env.R2_ACCESS_KEY_ID : (env.R2_ACCESS_KEY_ID ?? ENV.r2AccessKeyId);
  const secretAccessKey = isTest() ? env.R2_SECRET_ACCESS_KEY : (env.R2_SECRET_ACCESS_KEY ?? ENV.r2SecretAccessKey);

  if (!accountId || !accessKeyId || !secretAccessKey) {
    return null;
  }

  const client = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });

  const bucket = (isTest() ? env.R2_BUCKET_NAME : (env.R2_BUCKET_NAME ?? ENV.r2BucketName)) || "coway-assets";
  const rawPublicUrl = (isTest() ? env.R2_PUBLIC_URL : (env.R2_PUBLIC_URL ?? ENV.r2PublicUrl)) || "";

  return { client, bucket, publicUrl: rawPublicUrl.replace(/\/+$/, "") };
}

function normalizeKey(relKey: string): string {
  return relKey.replace(/^\/+/, "");
}

function appendHashSuffix(relKey: string): string {
  const hash = crypto.randomUUID().replace(/-/g, "").slice(0, 8);
  const lastDot = relKey.lastIndexOf(".");
  if (lastDot === -1) return `${relKey}_${hash}`;
  return `${relKey.slice(0, lastDot)}_${hash}${relKey.slice(lastDot)}`;
}

export async function storagePut(
  relKey: string,
  data: Buffer | Uint8Array | string,
  contentType = "application/octet-stream",
  opts?: { exactKey?: boolean },
): Promise<{ key: string; url: string; webpUrl?: string }> {
  const normKey = normalizeKey(relKey);
  const isPartnerDoc = normKey.startsWith("partner-docs/");
  const key = opts?.exactKey ? normKey : appendHashSuffix(normKey);
  const r2 = getR2Client();

  if (!r2) {
    if (isProd()) throw new Error("STORAGE_NOT_CONFIGURED: R2 credentials missing");
    console.warn("[storage] R2 미설정: 실제 업로드 안 됨");
    return { key, url: isPartnerDoc ? "" : `/assets/${key}` };
  }

  const body = Buffer.isBuffer(data) ? data : typeof data === "string" ? Buffer.from(data, "utf8") : Buffer.from(data);
  await r2.client.send(new PutObjectCommand({ Bucket: r2.bucket, Key: key, Body: body, ContentType: contentType }));
  const url = isPartnerDoc ? "" : r2.publicUrl ? `${r2.publicUrl}/${key}` : `/api/storage/${key}`;
  return { key, url };
}

export async function storageGet(relKey: string): Promise<{ key: string; url: string }> {
  const key = normalizeKey(relKey);
  const isPartnerDoc = key.startsWith("partner-docs/");
  const r2 = getR2Client();
  if (!r2) {
    if (isProd()) throw new Error("STORAGE_NOT_CONFIGURED: R2 credentials missing");
    console.warn("[storage] R2 미설정: 실제 업로드 안 됨");
    return { key, url: isPartnerDoc ? "" : `/assets/${key}` };
  }
  const url = isPartnerDoc ? "" : r2.publicUrl ? `${r2.publicUrl}/${key}` : `/api/storage/${key}`;
  return { key, url };
}

export async function storageGetSignedUrl(relKey: string, expiresIn = 3600): Promise<string> {
  const key = normalizeKey(relKey);
  const r2 = getR2Client();
  if (!r2) {
    if (isProd()) throw new Error("STORAGE_NOT_CONFIGURED: R2 credentials missing");
    return `/assets/${key}`;
  }
  return await getSignedUrl(r2.client, new GetObjectCommand({ Bucket: r2.bucket, Key: key }), { expiresIn });
}

export async function storageGetObject(relKey: string): Promise<{ stream: any; contentType?: string; contentLength?: number } | null> {
  const key = normalizeKey(relKey);
  const r2 = getR2Client();
  if (!r2) {
    if (isProd()) throw new Error("STORAGE_NOT_CONFIGURED");
    return null;
  }
  const res = await r2.client.send(new GetObjectCommand({ Bucket: r2.bucket, Key: key }));
  return { stream: res.Body, contentType: res.ContentType, contentLength: res.ContentLength };
}

export async function storageDelete(relKey: string): Promise<boolean> {
  const key = normalizeKey(relKey);
  const r2 = getR2Client();
  if (!r2) {
    if (isProd()) throw new Error("STORAGE_NOT_CONFIGURED");
    return true;
  }
  await r2.client.send(new DeleteObjectCommand({ Bucket: r2.bucket, Key: key }));
  return true;
}

export async function storageDeleteStale(prefix: string, maxAgeMs: number): Promise<number> {
  const r2 = getR2Client();
  if (!r2) return 0;
  const now = Date.now();
  let count = 0;
  let continuationToken: string | undefined = undefined;
  let page = 0;
  const maxPages = 10; // ponytail: 1회 최대 1만 개, 넘으면 다음 날 실행에서 앞에서부터 다시 — 1인 사업 규모에선 도달 안 함, 도달하면 커서 저장으로

  do {
    const list: any = await r2.client.send(
      new ListObjectsV2Command({
        Bucket: r2.bucket,
        Prefix: normalizeKey(prefix),
        ContinuationToken: continuationToken,
      })
    );
    if (list.Contents && list.Contents.length > 0) {
      for (const item of list.Contents) {
        if (item.Key && item.LastModified && (now - item.LastModified.getTime()) > maxAgeMs) {
          await r2.client.send(new DeleteObjectCommand({ Bucket: r2.bucket, Key: item.Key }));
          count++;
        }
      }
    }
    continuationToken = list.NextContinuationToken;
    page++;
  } while (continuationToken && page < maxPages);

  return count;
}
