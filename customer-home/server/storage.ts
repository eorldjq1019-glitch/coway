import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { ENV } from "./_core/env.js";

/**
 * 📸 Cloudflare R2 Storage Adapter (S3 Compatible)
 * 200-Line Single Responsibility Principle Compliant.
 */

function getR2Client(): { client: S3Client; bucket: string; publicUrl: string } | null {
  if (!ENV.r2AccountId || !ENV.r2AccessKeyId || !ENV.r2SecretAccessKey) {
    return null;
  }

  const client = new S3Client({
    region: "auto",
    endpoint: `https://${ENV.r2AccountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: ENV.r2AccessKeyId,
      secretAccessKey: ENV.r2SecretAccessKey,
    },
  });

  return {
    client,
    bucket: ENV.r2BucketName || "coway-assets",
    publicUrl: (ENV.r2PublicUrl || "").replace(/\/+$/, ""),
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
): Promise<{ key: string; url: string }> {
  const key = appendHashSuffix(normalizeKey(relKey));
  const r2 = getR2Client();

  if (r2) {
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

  // Fallback if R2 credentials are not set yet (Mock / Safe Dev Storage)
  return { key, url: `/assets/${key}` };
}

export async function storageGet(relKey: string): Promise<{ key: string; url: string }> {
  const key = normalizeKey(relKey);
  const r2 = getR2Client();

  if (r2 && r2.publicUrl) {
    return { key, url: `${r2.publicUrl}/${key}` };
  }

  return { key, url: `/assets/${key}` };
}

export async function storageGetSignedUrl(relKey: string, expiresIn = 3600): Promise<string> {
  const key = normalizeKey(relKey);
  const r2 = getR2Client();

  if (r2) {
    const command = new GetObjectCommand({
      Bucket: r2.bucket,
      Key: key,
    });
    return await getSignedUrl(r2.client, command, { expiresIn });
  }

  return `/assets/${key}`;
}
