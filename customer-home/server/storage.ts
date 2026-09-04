import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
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
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });

  const bucket = ENV.r2BucketName || "coway-assets";
  const rawPublicUrl = ENV.r2PublicUrl || "";

  return {
    client,
    bucket,
    publicUrl: rawPublicUrl.replace(/\/+$/, ""),
  };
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
): Promise<{ key: string; url: string; webpUrl?: string }> {
  const isWebp = contentType.includes("webp");
  const key = appendHashSuffix(normalizeKey(relKey));
  const r2 = getR2Client();

  if (!r2) {
    if (isProd()) {
      throw new Error("STORAGE_NOT_CONFIGURED: R2_ACCOUNT_ID/R2_ACCESS_KEY_ID/R2_SECRET_ACCESS_KEY missing");
    }
    console.warn("[storage] R2 미설정: 실제 업로드 안 됨");
    return { key, url: `/assets/${key}` };
  }

  const body = Buffer.isBuffer(data)
    ? data
    : typeof data === "string"
    ? Buffer.from(data, "utf8")
    : Buffer.from(data);

  await r2.client.send(
    new PutObjectCommand({
      Bucket: r2.bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
    }),
  );

  const url = r2.publicUrl ? `${r2.publicUrl}/${key}` : `/api/storage/${key}`;
  return { key, url };
}

export async function storageGet(relKey: string): Promise<{ key: string; url: string }> {
  const key = normalizeKey(relKey);
  const r2 = getR2Client();

  if (!r2) {
    if (isProd()) {
      throw new Error("STORAGE_NOT_CONFIGURED: R2_ACCOUNT_ID/R2_ACCESS_KEY_ID/R2_SECRET_ACCESS_KEY missing");
    }
    console.warn("[storage] R2 미설정: 실제 업로드 안 됨");
    return { key, url: `/assets/${key}` };
  }

  if (r2.publicUrl) {
    return { key, url: `${r2.publicUrl}/${key}` };
  }

  return { key, url: `/api/storage/${key}` };
}

export async function storageGetSignedUrl(relKey: string, expiresIn = 3600): Promise<string> {
  const key = normalizeKey(relKey);
  const r2 = getR2Client();

  if (!r2) {
    if (isProd()) {
      throw new Error("STORAGE_NOT_CONFIGURED: R2_ACCOUNT_ID/R2_ACCESS_KEY_ID/R2_SECRET_ACCESS_KEY missing");
    }
    console.warn("[storage] R2 미설정: 실제 업로드 안 됨");
    return `/assets/${key}`;
  }

  const command = new GetObjectCommand({
    Bucket: r2.bucket,
    Key: key,
  });
  return await getSignedUrl(r2.client, command, { expiresIn });
}
