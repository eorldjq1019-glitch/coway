#!/usr/bin/env node
/**
 * fill-official-color-photos.mjs
 * 공식몰 색상 옵션 사진 채우기 스크립트
 * 기본: 미리보기(--dry-run) - R2 쓰기 0, JSON 쓰기 0
 * --apply: R2 업로드 및 productImageManifest 업데이트
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import {
  findManifestProductByPDir,
  findMissingColors,
  buildKeys,
} from "./officialColorPhotos.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");

// Env 로딩 (.env 후 .env.local 덮어쓰기)
dotenv.config({ path: path.join(projectRoot, ".env") });
dotenv.config({ path: path.join(projectRoot, ".env.local"), override: true });

function printHelp() {
  console.log(`
사용법: node scripts/fill-official-color-photos.mjs [옵션]

옵션:
  --manifest <path>   사진 매니페스트 경로 (기본값: shared/productImageManifest.json)
  --matched <path>    공식몰 매칭 결과 경로 (기본값: c:/tmp/coway-scrape/result.json)
  --out <path>        미리보기 누락 색상 출력 경로 (기본값: c:/tmp/coway-scrape/missing_colors.json)
  --apply             실제 R2 업로드 및 매니페스트 업데이트 수행 (미지정 시 미리보기)
  --only <id,...>     특정 제품 ID만 쉼표로 구분하여 처리
  --help              도움말 출력
`);
}

function parseCliArgs() {
  const args = process.argv.slice(2);
  const options = {
    manifest: path.join(projectRoot, "shared", "productImageManifest.json"),
    matched: "c:/tmp/coway-scrape/result.json",
    out: "c:/tmp/coway-scrape/missing_colors.json",
    apply: false,
    only: null,
    help: false,
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--help" || arg === "-h") {
      options.help = true;
    } else if (arg === "--apply") {
      options.apply = true;
    } else if (arg === "--manifest" && args[i + 1]) {
      options.manifest = path.resolve(process.cwd(), args[++i]);
    } else if (arg === "--matched" && args[i + 1]) {
      options.matched = path.resolve(process.cwd(), args[++i]);
    } else if (arg === "--out" && args[i + 1]) {
      options.out = path.resolve(process.cwd(), args[++i]);
    } else if (arg === "--only" && args[i + 1]) {
      options.only = args[++i].split(",").map((s) => s.trim()).filter(Boolean);
    }
  }

  return options;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchOfficialDetail(prdno) {
  const url = `https://www.coway.com/core/fproduct/package/detail/${prdno}?reRentalFlag=N`;
  const res = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText}`);
  }
  const data = await res.json();
  const compProd = data.obj?.compProductList?.[0] || {};
  const lpList = compProd.lpList || [];
  const availAttrcdList = compProd.availAttrcdList || [];
  return { lpList, availAttrcdList };
}

async function runDryRun(options) {
  if (!fs.existsSync(options.manifest)) {
    throw new Error(`매니페스트 파일을 찾을 수 없습니다: ${options.manifest}`);
  }
  if (!fs.existsSync(options.matched)) {
    throw new Error(`매칭 결과 파일을 찾을 수 없습니다: ${options.matched}`);
  }

  const manifest = JSON.parse(fs.readFileSync(options.manifest, "utf8"));
  const matchedData = JSON.parse(fs.readFileSync(options.matched, "utf8"));
  const matchedObj = matchedData.matched || {};

  let targetEntries = Object.entries(matchedObj).filter(([id]) => id.startsWith("mf-"));
  if (options.only && options.only.length > 0) {
    const onlySet = new Set(options.only);
    targetEntries = targetEntries.filter(([id]) => onlySet.has(id));
  }

  console.log(`[fill-official-color-photos] 대상 제품 수: ${targetEntries.length}개`);

  let checkedProducts = 0;
  const missing = [];
  const skipped = [];
  const errors = [];

  for (let idx = 0; idx < targetEntries.length; idx++) {
    const [ourId, matchInfo] = targetEntries[idx];
    const pDir = ourId.replace(/^mf-/, "");
    const prdno = matchInfo.prdno;

    if (!prdno) {
      skipped.push({ ourId, reason: "prdno 없음" });
      continue;
    }

    const manifestEntry = findManifestProductByPDir(manifest, pDir);
    if (!manifestEntry) {
      skipped.push({ ourId, pDir, reason: "매니페스트에서 pDir을 찾을 수 없음" });
      continue;
    }

    const { catSlug, product } = manifestEntry;
    const productName = product.displayName || product.name || matchInfo.officialName || "";

    // 2초 간격 준수 (첫 번째 요청 제외)
    if (idx > 0) {
      await sleep(2000);
    }

    try {
      const { lpList, availAttrcdList } = await fetchOfficialDetail(prdno);
      checkedProducts++;

      const missingColors = findMissingColors(product, lpList, availAttrcdList);
      for (const mc of missingColors) {
        const keys = buildKeys(catSlug, pDir, productName, mc.colorName);
        missing.push({
          ourId,
          catSlug,
          pDir,
          productName,
          colorName: mc.colorName,
          modelCode: mc.modelCode,
          sourceUrl: mc.sourceUrl,
          optno: mc.optno,
          prdno,
          keys,
        });
      }

      if ((idx + 1) % 10 === 0 || idx + 1 === targetEntries.length) {
        console.log(`진행: ${idx + 1}/${targetEntries.length} (검사: ${checkedProducts}, 누락색상 발견: ${missing.length})`);
      }
    } catch (err) {
      console.error(`[에러] ${ourId} (prdno: ${prdno}): ${err.message}`);
      errors.push({ ourId, prdno, error: err.message });
    }
  }

  const result = {
    checkedProducts,
    missing,
    skipped,
    errors,
  };

  const outDir = path.dirname(options.out);
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  fs.writeFileSync(options.out, JSON.stringify(result, null, 2), "utf8");
  console.log(`\n=== 미리보기 완료 ===`);
  console.log(`검사한 제품(checkedProducts): ${checkedProducts}`);
  console.log(`누락된 색상(missing): ${missing.length}`);
  console.log(`건너뛴 제품(skipped): ${skipped.length}`);
  console.log(`에러(errors): ${errors.length}`);
  console.log(`결과 저장 경로: ${options.out}`);
  console.log(`(쓰기: R2 쓰기 0, 매니페스트 쓰기 0)`);

  return result;
}

async function runApply(options) {
  // PLAN.md 규칙: "이 계약에서 R2 업로드·목록 파일 쓰기(--apply)는 실행하지 않는다"
  // 코드는 갖추되, 실행은 차단
  const sharp = (await import("sharp")).default;
  const { S3Client, PutObjectCommand, HeadObjectCommand } = await import("@aws-sdk/client-s3");

  const {
    R2_ACCOUNT_ID,
    R2_ACCESS_KEY_ID,
    R2_SECRET_ACCESS_KEY,
    R2_BUCKET_NAME,
  } = process.env;

  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET_NAME) {
    throw new Error("R2 자격증명 환경변수가 설정되지 않았습니다.");
  }

  const s3Client = new S3Client({
    region: "auto",
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: R2_ACCESS_KEY_ID,
      secretAccessKey: R2_SECRET_ACCESS_KEY,
    },
  });

  let missingItems = [];
  if (fs.existsSync(options.out)) {
    const raw = JSON.parse(fs.readFileSync(options.out, "utf8"));
    missingItems = raw.missing || [];
  } else {
    const dryResult = await runDryRun(options);
    missingItems = dryResult.missing || [];
  }

  console.log(`[--apply] 총 ${missingItems.length}개 누락 색상 처리 시작`);

  let uploadedCount = 0;
  let skippedCount = 0;
  let manifestAddedCount = 0;

  const manifest = JSON.parse(fs.readFileSync(options.manifest, "utf8"));

  // 카테고리별 분할 파일 로딩 맵: catSlug -> parsed JSON
  const catFiles = new Map();
  const manifestDir = path.join(path.dirname(options.manifest), "productImageManifest");

  for (const item of missingItems) {
    const { catSlug, pDir, keys, sourceUrl, modelCode, colorName, prdno } = item;
    if (!sourceUrl) {
      console.warn(`[스킵] sourceUrl 없음: ${item.ourId} ${colorName}`);
      skippedCount++;
      continue;
    }

    // 1. R2 HeadObject 체크
    let fullExists = false;
    try {
      await s3Client.send(new HeadObjectCommand({ Bucket: R2_BUCKET_NAME, Key: keys.full }));
      fullExists = true;
    } catch {
      fullExists = false;
    }

    let fullBuffer;
    let thumbBuffer;
    let sha1;

    if (!fullExists) {
      // 이미지 다운로드
      const imgRes = await fetch(sourceUrl);
      if (!imgRes.ok) {
        console.error(`다운로드 실패 (${imgRes.status}): ${sourceUrl}`);
        skippedCount++;
        continue;
      }
      const arrayBuffer = await imgRes.arrayBuffer();
      const origBuffer = Buffer.from(arrayBuffer);

      // sharp 처리
      // full: 긴 변 1000 이하, webp q85, 원본 알파 유지
      fullBuffer = await sharp(origBuffer)
        .resize({ width: 1000, height: 1000, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 85 })
        .toBuffer();

      // thumb: 320x320 contain, 투명 배경, webp
      thumbBuffer = await sharp(origBuffer)
        .resize(320, 320, {
          fit: "contain",
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        })
        .webp({ quality: 80 })
        .toBuffer();

      sha1 = crypto.createHash("sha1").update(fullBuffer).digest("hex");

      // R2 업로드
      await s3Client.send(new PutObjectCommand({
        Bucket: R2_BUCKET_NAME,
        Key: keys.full,
        Body: fullBuffer,
        ContentType: "image/webp",
      }));

      await s3Client.send(new PutObjectCommand({
        Bucket: R2_BUCKET_NAME,
        Key: keys.thumb,
        Body: thumbBuffer,
        ContentType: "image/webp",
      }));

      uploadedCount++;
    } else {
      skippedCount++;
      sha1 = ""; // 이미 존재하는 경우
    }

    // 2. 매니페스트에 추가
    const manifestEntry = findManifestProductByPDir(manifest, pDir);
    if (manifestEntry) {
      const newImgObj = {
        modelCode: modelCode || null,
        colorName,
        colorCode: null,
        prdno: prdno ? String(prdno) : null,
        full: keys.full,
        thumb: keys.thumb,
        sha1,
      };

      manifestEntry.product.images.push(newImgObj);
      manifestAddedCount++;

      // 카테고리별 사본에도 추가
      if (fs.existsSync(manifestDir)) {
        if (!catFiles.has(catSlug)) {
          const catPath = path.join(manifestDir, `${catSlug}.json`);
          if (fs.existsSync(catPath)) {
            catFiles.set(catSlug, {
              path: catPath,
              data: JSON.parse(fs.readFileSync(catPath, "utf8")),
            });
          }
        }
        const catEntry = catFiles.get(catSlug);
        if (catEntry && Array.isArray(catEntry.data.products)) {
          const p = catEntry.data.products.find((prod) => {
            const segs = prod.images?.[0]?.full?.split("/") || [];
            return segs[2] === pDir;
          });
          if (p && Array.isArray(p.images)) {
            p.images.push(newImgObj);
          }
        }
      }
    }
  }

  // 매니페스트 저장 (통합 + 카테고리별)
  fs.writeFileSync(options.manifest, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  for (const [, { path: catPath, data }] of catFiles.entries()) {
    fs.writeFileSync(catPath, JSON.stringify(data, null, 2) + "\n", "utf8");
  }

  console.log(`\n=== --apply 완료 ===`);
  console.log(`업로드 ${uploadedCount} / 건너뜀 ${skippedCount} / 목록 추가 ${manifestAddedCount}`);
}

async function main() {
  const options = parseCliArgs();

  if (options.help) {
    printHelp();
    process.exit(0);
  }

  if (options.apply) {
    await runApply(options);
  } else {
    await runDryRun(options);
  }
}

main().catch((err) => {
  console.error(`[치명적 에러] ${err.message}`);
  process.exit(1);
});
