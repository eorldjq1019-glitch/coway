import crypto from "node:crypto";
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { ENV, getProcessEnv, isTest } from "./_core/env.js";

/**
 * 🔒 Private Cloudflare R2 Storage Adapter (서류 전용 비공개 버킷)
 * 200-Line Single Responsibility Principle Compliant.
 */

const ALLOWED_PREFIXES = ["partner-docs/", "auditLogs/"] as const;

function getPrivateR2Client(): { client: S3Client; bucket: string } {
  const env = getProcessEnv();
  const accountId = isTest() ? env.R2_ACCOUNT_ID : (env.R2_ACCOUNT_ID ?? ENV.r2AccountId);
  const accessKeyId = isTest() ? env.R2_PRIVATE_ACCESS_KEY_ID : (env.R2_PRIVATE_ACCESS_KEY_ID ?? ENV.r2PrivateAccessKeyId);
  const secretAccessKey = isTest() ? env.R2_PRIVATE_SECRET_ACCESS_KEY : (env.R2_PRIVATE_SECRET_ACCESS_KEY ?? ENV.r2PrivateSecretAccessKey);
  const bucket = isTest() ? env.R2_PRIVATE_BUCKET_NAME : (env.R2_PRIVATE_BUCKET_NAME ?? ENV.r2PrivateBucketName);

  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    throw new Error("PRIVATE_STORAGE_NOT_CONFIGURED: R2 private credentials or bucket missing");
  }

  const client = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });

  return { client, bucket };
}

function normalizeKey(relKey: string): string {
  const norm = relKey.replace(/^\/+/, "");
  if (!ALLOWED_PREFIXES.some((p) => norm.startsWith(p))) {
    throw new Error("INVALID_STORAGE_KEY_PREFIX: Private keys must start with partner-docs/ or auditLogs/");
  }
  return norm;
}

function appendHashSuffix(relKey: string): string {
  const hash = crypto.randomUUID().replace(/-/g, "").slice(0, 8);
  const lastDot = relKey.lastIndexOf(".");
  if (lastDot === -1) return `${relKey}_${hash}`;
  return `${relKey.slice(0, lastDot)}_${hash}${relKey.slice(lastDot)}`;
}

export async function privatePut(
  relKey: string,
  data: Buffer | Uint8Array | string,
  contentType = "application/octet-stream",
  opts?: { exactKey?: boolean }
): Promise<{ key: string }> {
  const normKey = normalizeKey(relKey);
  const key = opts?.exactKey ? normKey : appendHashSuffix(normKey);
  const r2 = getPrivateR2Client();

  const body = Buffer.isBuffer(data) ? data : typeof data === "string" ? Buffer.from(data, "utf8") : Buffer.from(data);
  await r2.client.send(new PutObjectCommand({ Bucket: r2.bucket, Key: key, Body: body, ContentType: contentType }));
  return { key };
}

export async function privateSignedUrl(relKey: string, expiresIn = 300): Promise<string> {
  const key = normalizeKey(relKey);
  const r2 = getPrivateR2Client();
  return await getSignedUrl(r2.client, new GetObjectCommand({ Bucket: r2.bucket, Key: key }), { expiresIn });
}

export async function privateDelete(relKey: string): Promise<boolean> {
  const key = normalizeKey(relKey);
  const r2 = getPrivateR2Client();
  await r2.client.send(new DeleteObjectCommand({ Bucket: r2.bucket, Key: key }));
  return true;
}

export async function privateGetObject(relKey: string): Promise<{ stream: any; contentType?: string; contentLength?: number } | null> {
  const key = normalizeKey(relKey);
  const r2 = getPrivateR2Client();
  try {
    const res = await r2.client.send(new GetObjectCommand({ Bucket: r2.bucket, Key: key }));
    return { stream: res.Body, contentType: res.ContentType, contentLength: res.ContentLength };
  } catch (err: any) {
    if (err?.name === "NoSuchKey" || err?.$metadata?.httpStatusCode === 404) return null;
    throw err;
  }
}
