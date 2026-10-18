// customer-home/scripts/gen-official-prdno-map.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function generateOfficialPrdnoMap(options = {}) {
  const inputPath = options.input || "c:/tmp/coway-scrape/result.json";
  const outputPath =
    options.output ||
    path.resolve(__dirname, "../shared/officialPrdnoMap.json");

  if (!fs.existsSync(inputPath)) {
    throw new Error(`Input file not found: ${inputPath}`);
  }

  const raw = fs.readFileSync(inputPath, "utf-8");
  const data = JSON.parse(raw);
  const matched = data.matched || {};

  const map = {};
  const excluded = [];
  const prdnoToProductIds = new Map();

  for (const [prodId, val] of Object.entries(matched)) {
    const rawPrdno = val?.prdno;
    const num = Number(rawPrdno);
    if (!rawPrdno || isNaN(num) || num <= 0 || !Number.isInteger(num)) {
      excluded.push({ prodId, prdno: rawPrdno });
      continue;
    }

    const models = Array.isArray(val.officialModels)
      ? val.officialModels
          .map((m) => (typeof m === "string" ? m.trim() : ""))
          .filter(Boolean)
      : [];

    map[prodId] = {
      prdno: num,
      models,
    };

    if (!prdnoToProductIds.has(num)) {
      prdnoToProductIds.set(num, []);
    }
    prdnoToProductIds.get(num).push(prodId);
  }

  const shared = [];
  for (const [prdno, prodIds] of prdnoToProductIds.entries()) {
    if (prodIds.length > 1) {
      shared.push({ prdno, productIds: prodIds });
    }
  }

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(map, null, 2), "utf-8");

  return {
    totalMatched: Object.keys(matched).length,
    validCount: Object.keys(map).length,
    excluded,
    shared,
    outputPath,
  };
}

if (process.argv[1] === __filename) {
  const result = generateOfficialPrdnoMap();
  console.log(`[gen-official-prdno-map] Generated map with ${result.validCount} products.`);
  console.log(`[gen-official-prdno-map] Excluded: ${result.excluded.length}`);
  if (result.excluded.length > 0) {
    console.log(JSON.stringify(result.excluded, null, 2));
  }
  console.log(`[gen-official-prdno-map] Shared prdnos: ${result.shared.length}`);
  for (const s of result.shared) {
    console.log(`  prdno ${s.prdno}: ${s.productIds.join(", ")}`);
  }
}
