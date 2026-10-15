#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { Redis } from "@upstash/redis";
import { buildSnapshot } from "./staleSnapshot.mjs";

const CATALOG_STALE_KEY = "catalog:v1:stale";

function parseArgs() {
  const args = process.argv.slice(2);
  const getOpt = (flag) => {
    const idx = args.indexOf(flag);
    return idx !== -1 && args[idx + 1] ? args[idx + 1] : null;
  };

  return {
    help: args.includes("--help") || args.includes("-h"),
    apply: args.includes("--apply"),
    allowProd: args.includes("--allow-prod"),
    out: getOpt("--out"),
    reviewsPerProduct: getOpt("--reviews-per-product") ? Number(getOpt("--reviews-per-product")) : 2,
    baseDocsPath: getOpt("--base-docs") || "A:/안티그래비티/코웨이/customer-home/scripts/.seed-backup/products-prices-2026-10-15T16-32-41-341Z.json",
    officialPricesPath: getOpt("--official-prices") || "c:/tmp/coway-scrape/official_prices_reviews.json",
    officialTypesPath: getOpt("--official-types") || "c:/tmp/coway-scrape/official_types.json",
    hiddenIdsPath: getOpt("--hidden-ids") || "A:/안티그래비티/코웨이/customer-home/scripts/.seed-backup/products-placeholder-visible-1792082692301.json",
  };
}

async function main() {
  const opts = parseArgs();

  if (opts.help) {
    console.log(`사용법: node --env-file=.env --import tsx scripts/build-stale-snapshot.mjs [options]

옵션:
  --out <path>                  스냅숏 결과를 저장할 JSON 파일 경로
  --reviews-per-product <num>   제품당 최대 후기 수 (기본값: 2)
  --base-docs <path>            제품 문서 전체 스냅숏 경로
  --official-prices <path>      공식몰 가격/후기 JSON 경로
  --official-types <path>       공식몰 타입/설명서 JSON 경로
  --hidden-ids <path>           숨김 제품 JSON 경로
  --apply                       Redis 보관본 키에 기록 (반드시 --allow-prod 필요)
  --allow-prod                  운영 반영 허용 플래그
  --help, -h                    도움말 출력
`);
    process.exit(0);
  }

  if (!fs.existsSync(opts.baseDocsPath)) {
    console.error(`Error: baseDocs file not found: ${opts.baseDocsPath}`);
    process.exit(1);
  }
  if (!fs.existsSync(opts.officialPricesPath)) {
    console.error(`Error: officialPrices file not found: ${opts.officialPricesPath}`);
    process.exit(1);
  }
  if (!fs.existsSync(opts.officialTypesPath)) {
    console.error(`Error: officialTypes file not found: ${opts.officialTypesPath}`);
    process.exit(1);
  }

  const baseDocs = JSON.parse(fs.readFileSync(opts.baseDocsPath, "utf8"));
  const officialPrices = JSON.parse(fs.readFileSync(opts.officialPricesPath, "utf8"));
  const officialTypes = JSON.parse(fs.readFileSync(opts.officialTypesPath, "utf8"));
  let hiddenIds = [];
  if (fs.existsSync(opts.hiddenIdsPath)) {
    hiddenIds = JSON.parse(fs.readFileSync(opts.hiddenIdsPath, "utf8"));
  }

  const snapshot = buildSnapshot({
    baseDocs,
    officialPrices,
    officialTypes,
    hiddenIds,
    now: new Date(),
    reviewsPerProduct: opts.reviewsPerProduct,
  });

  const catalog = snapshot.catalog;
  const visibleProds = catalog.filter((p) => p.visible);
  const pricedProds = visibleProds.filter((p) => p.priceTable && Object.keys(p.priceTable.cells || {}).length > 0);
  let multiTypesCount = 0;
  let manualsCount = 0;
  for (const raw of Object.values(snapshot.productRaw)) {
    if (raw.typeOptions && raw.typeOptions.length >= 2) multiTypesCount++;
    if (raw.manuals && raw.manuals.length > 0) manualsCount++;
  }

  console.log(`[build-stale-snapshot] 요약:`);
  console.log(`  - 전체 제품 수 (catalog): ${catalog.length}`);
  console.log(`  - 노출 제품 수 (visible): ${visibleProds.length}`);
  console.log(`  - 가격 있는 제품 수 (priced): ${pricedProds.length}`);
  console.log(`  - 타입 2개 이상 제품 수: ${multiTypesCount}`);
  console.log(`  - 설명서 있는 제품 수: ${manualsCount}`);
  console.log(`  - 후기 수 (reviews): ${snapshot.reviews.length}`);
  console.log(`  - 카테고리 수 (categories): ${snapshot.categories.length}`);
  console.log(`  - 상세 원본 수 (productRaw): ${Object.keys(snapshot.productRaw).length}`);

  if (opts.out) {
    const outDir = path.dirname(path.resolve(opts.out));
    if (!fs.existsSync(outDir)) {
      fs.mkdirSync(outDir, { recursive: true });
    }
    fs.writeFileSync(opts.out, JSON.stringify(snapshot, null, 2), "utf8");
    console.log(`[build-stale-snapshot] 스냅숏 저장 완료: ${opts.out}`);
  }

  if (opts.apply) {
    if (!opts.allowProd) {
      console.error("Error: --apply requires --allow-prod");
      process.exit(1);
    }

    const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
    const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!redisUrl || !redisToken) {
      console.error("Error: UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN must be set");
      process.exit(1);
    }

    const redis = new Redis({ url: redisUrl, token: redisToken });
    console.log(`[build-stale-snapshot] Redis 보관본 쓰기 시작 (TTL: 86400s)...`);

    // 1. catalog stale
    await redis.set(CATALOG_STALE_KEY, JSON.stringify(snapshot.catalog), { ex: 86400 });
    const catCheck = await redis.get(CATALOG_STALE_KEY);
    console.log(`  - ${CATALOG_STALE_KEY}: len ${typeof catCheck === "string" ? catCheck.length : JSON.stringify(catCheck).length}`);

    // 2. public collections stale
    const writes = [
      { key: "pub:v1:stale:reviews:all", data: snapshot.reviews },
      { key: "pub:v1:stale:categories:public", data: snapshot.categories },
      { key: "pub:v1:stale:banners:raw", data: snapshot.banners },
      { key: "pub:v1:stale:sysconf:public", data: snapshot.sysconf },
    ];

    for (const w of writes) {
      await redis.set(w.key, JSON.stringify(w.data), { ex: 86400 });
      const check = await redis.get(w.key);
      console.log(`  - ${w.key}: len ${typeof check === "string" ? check.length : JSON.stringify(check).length}`);
    }

    // 3. product stale
    let prodCount = 0;
    for (const [id, raw] of Object.entries(snapshot.productRaw)) {
      const pKey = `pub:v1:stale:product:${id}`;
      await redis.set(pKey, JSON.stringify(raw), { ex: 86400 });
      prodCount++;
    }
    console.log(`  - pub:v1:stale:product:<id>: ${prodCount}건 기록 완료`);
  }
}

main().catch((err) => {
  console.error("Error in build-stale-snapshot:", err);
  process.exit(1);
});
