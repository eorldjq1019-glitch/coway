#!/usr/bin/env node
/**
 * customer-home/scripts/upload-official-banners.mjs
 * 코웨이 공식 배너 이미지 다운로드, WebP 변환(GIF는 원본 유지) 및 Cloudflare R2 업로드
 * 기본: dry-run 미리보기, --apply 시 실제 업로드 및 official_banners.uploaded.json 생성
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import sharp from "sharp";
import { S3Client, PutObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { slugifyBannerFile } from "./officialBanners.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");

// Env 로딩 (.env 후 .env.local 덮어쓰기)
dotenv.config({ path: path.join(projectRoot, ".env") });
dotenv.config({ path: path.join(projectRoot, ".env.local"), override: true });

const args = process.argv.slice(2);

if (args.includes("--help") || args.includes("-h")) {
  console.log(`사용법: node scripts/upload-official-banners.mjs --input <json> [options]

옵션:
  --input <file>     수집된 공식 배너 JSON 파일 경로 (필수)
  --apply            실제 R2 업로드 실행 (기본값: dry-run 미리보기)
  --quality <num>    WebP 압축 품질 (기본값: 82)
  --help, -h         도움말 출력
`);
  process.exit(0);
}

const inputIdx = args.indexOf("--input");
if (inputIdx === -1 || !args[inputIdx + 1]) {
  console.error("Error: --input <json> is required");
  process.exit(1);
}
const inputPath = args[inputIdx + 1];

const isApply = args.includes("--apply");

let quality = 82;
const qIdx = args.indexOf("--quality");
if (qIdx >= 0 && args[qIdx + 1]) {
  const parsedQ = parseInt(args[qIdx + 1], 10);
  if (!isNaN(parsedQ) && parsedQ >= 1 && parsedQ <= 100) quality = parsedQ;
}

if (!fs.existsSync(inputPath)) {
  console.error(`Error: 입력 파일이 존재하지 않습니다: ${inputPath}`);
  process.exit(1);
}

let bannerData;
try {
  bannerData = JSON.parse(fs.readFileSync(inputPath, "utf-8"));
} catch (e) {
  console.error(`Error: JSON 파싱 실패: ${e.message}`);
  process.exit(1);
}

const banners = bannerData.banners || [];

const {
  R2_ACCOUNT_ID,
  R2_ACCESS_KEY_ID,
  R2_SECRET_ACCESS_KEY,
  R2_BUCKET_NAME,
  R2_PUBLIC_URL = "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev",
} = process.env;

let s3Client = null;
if (isApply) {
  const missing = [];
  if (!R2_ACCOUNT_ID) missing.push("R2_ACCOUNT_ID");
  if (!R2_ACCESS_KEY_ID) missing.push("R2_ACCESS_KEY_ID");
  if (!R2_SECRET_ACCESS_KEY) missing.push("R2_SECRET_ACCESS_KEY");
  if (!R2_BUCKET_NAME) missing.push("R2_BUCKET_NAME");

  if (missing.length > 0) {
    console.error(`❌ Missing R2 credentials for --apply: ${missing.join(", ")}`);
    process.exit(1);
  }

  s3Client = new S3Client({
    region: "auto",
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: R2_ACCESS_KEY_ID,
      secretAccessKey: R2_SECRET_ACCESS_KEY,
    },
  });
}

console.log(`[upload-official-banners] Mode: ${isApply ? "APPLY (실제 업로드)" : "PREVIEW (미리보기)"} (banners: ${banners.length})`);

async function fetchImageBuffer(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`);
  }
  const arrayBuffer = await res.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

async function processImage(buf, srcUrl, isMobile) {
  const isGif = srcUrl.toLowerCase().includes(".gif");
  if (isGif) {
    return {
      buffer: buf,
      contentType: "image/gif",
      ext: "gif",
    };
  }

  const maxWidth = isMobile ? 900 : 1600;
  const image = sharp(buf);
  const metadata = await image.metadata();

  let pipeline = sharp(buf);
  if (metadata.width && metadata.width > maxWidth) {
    pipeline = pipeline.resize({ width: maxWidth, withoutEnlargement: true });
  }

  const webpBuffer = await pipeline.webp({ quality }).toBuffer();
  return {
    buffer: webpBuffer,
    contentType: "image/webp",
    ext: "webp",
  };
}

async function uploadToR2(key, buffer, contentType) {
  try {
    await s3Client.send(
      new HeadObjectCommand({
        Bucket: R2_BUCKET_NAME,
        Key: key,
      })
    );
    // Already exists
    return false;
  } catch (err) {
    if (err.name !== "NotFound" && err.$metadata?.httpStatusCode !== 404) {
      // not a 404 error, could be something else
    }
  }

  await s3Client.send(
    new PutObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: key,
      Body: buffer,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    })
  );
  return true;
}

async function main() {
  const updatedBanners = [];
  let totalTasks = 0;
  let uploadCount = 0;
  let skipCount = 0;

  for (let i = 0; i < banners.length; i++) {
    const b = banners[i];
    const baseSlug = slugifyBannerFile(b.title, b.rawNumber || i + 1);

    // PC Task
    const pcExt = b.pcSrc.toLowerCase().includes(".gif") ? "gif" : "webp";
    const pcKey = `banners/official/${baseSlug}-pc.${pcExt}`;
    const pcPublicUrl = `${R2_PUBLIC_URL.replace(/\/$/, "")}/${pcKey}`;

    // Mobile Task (if any)
    let moPublicUrl = null;
    let moKey = null;
    let moExt = null;
    if (b.mobileSrc) {
      moExt = b.mobileSrc.toLowerCase().includes(".gif") ? "gif" : "webp";
      moKey = `banners/official/${baseSlug}-mo.${moExt}`;
      moPublicUrl = `${R2_PUBLIC_URL.replace(/\/$/, "")}/${moKey}`;
    }

    totalTasks += b.mobileSrc ? 2 : 1;

    if (!isApply) {
      if (i < 5) {
        console.log(`[Preview] #${i + 1} [${b.kind}] ${b.title}`);
        console.log(`  PC: ${pcKey} <- ${b.pcSrc}`);
        if (moKey) {
          console.log(`  MO: ${moKey} <- ${b.mobileSrc}`);
        }
      }
      updatedBanners.push({
        ...b,
        imageUrl: pcPublicUrl,
        mobileImageUrl: moPublicUrl,
      });
      continue;
    }

    // Apply mode
    try {
      // 1. Process PC
      const pcRaw = await fetchImageBuffer(b.pcSrc);
      const pcProcessed = await processImage(pcRaw, b.pcSrc, false);
      const pcUploaded = await uploadToR2(pcKey, pcProcessed.buffer, pcProcessed.contentType);
      if (pcUploaded) uploadCount++;
      else skipCount++;

      // 2. Process Mobile
      if (b.mobileSrc && moKey) {
        const moRaw = await fetchImageBuffer(b.mobileSrc);
        const moProcessed = await processImage(moRaw, b.mobileSrc, true);
        const moUploaded = await uploadToR2(moKey, moProcessed.buffer, moProcessed.contentType);
        if (moUploaded) uploadCount++;
        else skipCount++;
      }

      updatedBanners.push({
        ...b,
        imageUrl: pcPublicUrl,
        mobileImageUrl: moPublicUrl,
      });
    } catch (err) {
      console.error(`Failed processing banner #${i + 1} (${b.title}):`, err.message);
      updatedBanners.push(b);
    }
  }

  const outUploadedJson = inputPath.replace(/\.json$/i, ".uploaded.json");
  const outputResult = {
    ...bannerData,
    uploadedAt: new Date().toISOString(),
    banners: updatedBanners,
  };

  if (isApply) {
    fs.writeFileSync(outUploadedJson, JSON.stringify(outputResult, null, 2), "utf-8");
    console.log(`[upload-official-banners] Complete. Uploaded: ${uploadCount}, Skipped: ${skipCount}`);
    console.log(`[upload-official-banners] Saved uploaded metadata to: ${outUploadedJson}`);
  } else {
    console.log(`[upload-official-banners] Dry-run preview complete for ${banners.length} banners (${totalTasks} images).`);
    console.log(`[upload-official-banners] Use --apply to execute upload.`);
  }
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
