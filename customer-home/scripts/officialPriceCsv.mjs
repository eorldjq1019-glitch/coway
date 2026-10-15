export const CSV_HEADER = "productId,productName,channel,term,careType,monthlyFee,autoDebitIncluded,version,widthMm,heightMm,depthMm,firstPurchase,bundle";

const VALID_TERMS = new Set([36, 60, 72, 84, 108]);
const VALID_CARE_TYPES = new Set(["visit", "self"]);

export function buildOfficialPriceCsv(official, { skipIds = new Set(), nameById = {} } = {}) {
  const rows = [];
  const skipped = [];
  const seenCombinations = new Set();

  const products = official?.products || {};

  for (const [id, product] of Object.entries(products)) {
    if (skipIds.has(id)) {
      skipped.push({ id, reason: "기존 가격표 있음" });
      continue;
    }

    const rawName = nameById[id] || product?.name || id;
    const cleanName = String(rawName).replace(/[,"]/g, " ").replace(/\s+/g, " ").trim();

    const prices = Array.isArray(product?.prices) ? product.prices : [];
    let addedCount = 0;

    for (const p of prices) {
      if (!p || typeof p !== "object") continue;
      const careType = p.careType;
      const term = Number(p.termMonths);
      const fee = p.monthlyFee;

      if (!VALID_CARE_TYPES.has(careType)) continue;
      if (!VALID_TERMS.has(term)) continue;

      if (typeof fee !== "number" || !Number.isInteger(fee) || fee <= 0 || fee > 99_999_999) {
        continue;
      }

      const comboKey = `${id}:${term}:${careType}`;
      if (seenCombinations.has(comboKey)) {
        continue;
      }
      seenCombinations.add(comboKey);

      rows.push(`${id},"${cleanName}",general,${term},${careType},${fee}`);
      addedCount++;
    }

    if (addedCount === 0) {
      skipped.push({ id, reason: "가격 없음" });
    }
  }

  const csv = [CSV_HEADER, ...rows].join("\n");

  return {
    csv,
    rows,
    skipped,
  };
}
