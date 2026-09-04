#!/usr/bin/env node
/**
 * R2 제품 이미지 일괄 처리 및 업로드 스크립트
 * 기본 실행: dry-run (검사 및 매니페스트 생성)
 * 실제 업로드: --apply 플래그 지정 시 실행
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import sharp from "sharp";
import { S3Client, PutObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import {
  parseProductPath,
  buildR2Key,
  getCategorySlug,
  sanitizeModelCode,
  toDisplayName,
} from "../shared/productImageSlug.ts";
import { productImageManifestSchema } from "../shared/productImageManifest.schema.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");

// 1. Env 로딩 (.env 후 .env.local 덮어쓰기)
dotenv.config({ path: path.join(projectRoot, ".env") });
dotenv.config({ path: path.join(projectRoot, ".env.local"), override: true });

// 2. CLI 인자 파싱
const args = process.argv.slice(2);
const isApply = args.includes("--apply");
const isManifestOnly = args.includes("--manifest-only");
let quality = 80;
const qIdx = args.indexOf("--quality");
if (qIdx >= 0 && args[qIdx + 1]) {
  const parsedQ = parseInt(args[qIdx + 1], 10);
  if (!isNaN(parsedQ) && parsedQ >= 1 && parsedQ <= 100) quality = parsedQ;
}
let srcDir = "C:/Users/cs376/OneDrive/바탕 화면/01_코빌_사업관리/사업/코빌 사업자/코딩 웹앱/코웨이 특판앱/제품/제품 총정리";

for (let i = 0; i < args.length; i++) {
  if (args[i] === "--src" && args[i + 1]) {
    srcDir = args[i + 1];
    i++;
  }
}

console.log(`[r2-upload-products] Mode: ${isManifestOnly ? "--manifest-only (매니페스트만 생성)" : isApply ? "--apply (실제 R2 업로드)" : "dry-run (검사 및 매니페스트 준비)"} (quality=${quality})`);
console.log(`[r2-upload-products] Source: ${srcDir}`);

if (!fs.existsSync(srcDir)) {
  console.error(`❌ Source directory does not exist: ${srcDir}`);
  process.exit(1);
}

// 3. R2 환경변수 검증
const {
  R2_ACCOUNT_ID,
  R2_ACCESS_KEY_ID,
  R2_SECRET_ACCESS_KEY,
  R2_BUCKET_NAME,
  R2_PUBLIC_URL = "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev",
} = process.env;

let s3Client = null;
if (isApply && !isManifestOnly) {
  const missing = [];
  if (!R2_ACCOUNT_ID) missing.push("R2_ACCOUNT_ID");
  if (!R2_ACCESS_KEY_ID) missing.push("R2_ACCESS_KEY_ID");
  if (!R2_SECRET_ACCESS_KEY) missing.push("R2_SECRET_ACCESS_KEY");
  if (!R2_BUCKET_NAME) missing.push("R2_BUCKET_NAME");

  if (missing.length > 0) {
    console.error(`❌ Missing R2 credentials for --apply: ${missing.join(", ")}`);
    console.error("R2 자격증명 없음, dry-run만 완료");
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

// 4. 메타데이터 JSON 로딩
const metaLookup = new Map(); // modelCode -> { prdno, color_code, product_name }
try {
  const rootFiles = fs.readdirSync(srcDir);
  for (const rf of rootFiles) {
    if (rf.endsWith("_metadata.json")) {
      const fullMetaPath = path.join(srcDir, rf);
      const content = JSON.parse(fs.readFileSync(fullMetaPath, "utf8"));
      if (Array.isArray(content)) {
        for (const item of content) {
          const prdno = String(item.prdno || "");
          const pName = String(item.product_name || "");
          if (Array.isArray(item.variants)) {
            for (const v of item.variants) {
              const mCode = sanitizeModelCode(v.model_code || "");
              if (mCode) {
                metaLookup.set(mCode, {
                  prdno,
                  color_code: v.color_code || null,
                  product_name: pName,
                });
              }
            }
          }
        }
      }
    }
  }
} catch (err) {
  console.warn(`[r2-upload-products] Metadata loading notice: ${err.message}`);
}

// 5. 파일 순회 및 파싱
function walkDir(dir, results = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkDir(full, results);
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".png")) {
      results.push(full);
    }
  }
  return results;
}

const allPngFiles = walkDir(srcDir);
console.log(`[r2-upload-products] Discovered ${allPngFiles.length} PNG files.`);

const manifestErrors = [];
const parsedItems = [];
const categoryStats = new Map();

for (const fullPath of allPngFiles) {
  const relPath = path.relative(srcDir, fullPath);
  const parsed = parseProductPath(relPath);

  if ("error" in parsed) {
    manifestErrors.push(`${relPath}: ${parsed.error}`);
    continue;
  }

  const catSlug = parsed.categorySlug;
  const stat = categoryStats.get(parsed.category) || {
    category: parsed.category,
    slug: catSlug,
    files: 0,
    keys: 0,
    errors: 0,
  };
  stat.files++;
  stat.keys += 2; // full + thumb
  categoryStats.set(parsed.category, stat);

  parsedItems.push({
    ...parsed,
    fullPath,
    relPath,
  });
}

// 6. 에러 파일 기록
const errorLogPath = path.join(projectRoot, "MANIFEST_ERRORS.txt");
if (manifestErrors.length > 0) {
  fs.writeFileSync(errorLogPath, manifestErrors.join("\n"), "utf8");
  console.log(`⚠️ Wrote ${manifestErrors.length} errors to MANIFEST_ERRORS.txt`);
} else if (fs.existsSync(errorLogPath)) {
  fs.unlinkSync(errorLogPath);
}

// 7. 매니페스트 구조체 빌드
const manifest = {
  generatedAt: new Date().toISOString(),
  baseUrl: R2_PUBLIC_URL.replace(/\/+$/, ""),
  categories: {},
};

let uploadedCount = 0;
let skippedCount = 0;
let totalUploadedBytes = 0;

async function processItem(item) {
  const fullKey = buildR2Key({
    category: item.category,
    product: item.product,
    modelCode: item.modelCode,
    colorName: item.colorName,
    colorAbbr: item.colorAbbr,
    size: "full",
  });

  const thumbKey = buildR2Key({
    category: item.category,
    product: item.product,
    modelCode: item.modelCode,
    colorName: item.colorName,
    colorAbbr: item.colorAbbr,
    size: "thumb",
  });

  const fileBuf = fs.readFileSync(item.fullPath);
  const rawSha1 = crypto.createHash("sha1").update(fileBuf).digest("hex");

  // 메타데이터 매칭 (모델코드 기준)
  const meta = metaLookup.get(item.modelCode) || null;

  // 카테고리 매니페스트 슬롯 확보
  const catSlug = item.categorySlug;
  if (!manifest.categories[catSlug]) {
    manifest.categories[catSlug] = { products: [] };
  }

  const catObj = manifest.categories[catSlug];
  let prodObj = catObj.products.find((p) => p.name === item.product);
  if (!prodObj) {
    prodObj = {
      name: item.product,
      displayName: toDisplayName(item.product),
      subtype: item.subtype,
      modelCodes: [],
      images: [],
    };
    catObj.products.push(prodObj);
  } else if (!prodObj.displayName) {
    prodObj.displayName = toDisplayName(item.product);
  }

  if (!prodObj.modelCodes.includes(item.modelCode)) {
    prodObj.modelCodes.push(item.modelCode);
  }

  prodObj.images.push({
    modelCode: item.modelCode,
    colorName: item.colorName,
    colorCode: meta?.color_code || null,
    prdno: meta?.prdno || null,
    full: fullKey,
    thumb: thumbKey,
    sha1: rawSha1,
  });

  if (isApply && !isManifestOnly && s3Client) {
    // 2종 webp 생성
    const [fullWebp, thumbWebp] = await Promise.all([
      sharp(fileBuf)
        .resize({ width: 750, height: 750, fit: "inside", withoutEnlargement: true })
        .webp({ quality })
        .toBuffer(),
      sharp(fileBuf)
        .resize({ width: 320, height: 320, fit: "inside", withoutEnlargement: true })
        .webp({ quality: Math.min(quality, 75) })
        .toBuffer(),
    ]);

    // R2 업로드 (full)
    await uploadToR2(fullKey, fullWebp, rawSha1);
    // R2 업로드 (thumb)
    await uploadToR2(thumbKey, thumbWebp, rawSha1);
  }
}

async function uploadToR2(key, buffer, sha1Hash) {
  try {
    const head = await s3Client.send(
      new HeadObjectCommand({ Bucket: R2_BUCKET_NAME, Key: key })
    );
    const existingSha1 = head.Metadata?.["x-amz-meta-sha1"] || head.Metadata?.sha1;
    if (existingSha1 === sha1Hash) {
      skippedCount++;
      return;
    }
  } catch (err) {
    // 404/NotFound인 경우 업로드 진행
  }

  await s3Client.send(
    new PutObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: key,
      Body: buffer,
      ContentType: "image/webp",
      CacheControl: "public, max-age=31536000, immutable",
      Metadata: {
        sha1: sha1Hash,
        "x-amz-meta-sha1": sha1Hash,
      },
    })
  );
  uploadedCount++;
  totalUploadedBytes += buffer.length;
}

// 8. 전수 처리 실행
console.log(`[r2-upload-products] Processing ${parsedItems.length} items...`);
for (const item of parsedItems) {
  await processItem(item);
}

// 9. 매니페스트 검증 및 저장
const validatedManifest = productImageManifestSchema.parse(manifest);
const manifestOutputPath = path.join(projectRoot, "shared", "productImageManifest.json");
fs.writeFileSync(manifestOutputPath, JSON.stringify(validatedManifest, null, 2), "utf8");
console.log(`✅ [r2-upload-products] Manifest written and validated: ${manifestOutputPath}`);

// 10. 통계 리포트 출력
console.log("\n--- Category Summary Table ---");
console.log("| 카테고리 | appliance 슬러그 | 파일 수 | 생성 키 수 | 에러 수 |");
console.log("|---|---|---|---|---|");
let totalFiles = 0;
let totalKeys = 0;
for (const stat of categoryStats.values()) {
  console.log(`| ${stat.category} | ${stat.slug} | ${stat.files} | ${stat.keys} | ${stat.errors} |`);
  totalFiles += stat.files;
  totalKeys += stat.keys;
}
console.log(`| 합계 | - | ${totalFiles} | ${totalKeys} | ${manifestErrors.length} |`);
console.log("------------------------------\n");

if (isApply) {
  console.log(`[r2-upload-products] Apply Summary:`);
  console.log(`   - Uploaded: ${uploadedCount} keys`);
  console.log(`   - Skipped (idempotent): ${skippedCount} keys`);
  console.log(`   - Total uploaded bytes: ${(totalUploadedBytes / (1024 * 1024)).toFixed(2)} MB`);
} else {
  console.log(`[r2-upload-products] Dry-run complete. Total keys to upload: ${totalKeys}`);
}
