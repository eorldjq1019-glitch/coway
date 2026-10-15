const VALID_TERMS = new Set([36, 60, 72, 84, 108]);

export function matchVariantModelCodes(officialCodes, variantCodes) {
  if (!Array.isArray(officialCodes) || !Array.isArray(variantCodes)) return [];
  const validOfficial = officialCodes.filter((c) => typeof c === "string" && c.length > 0);
  const matched = [];

  for (const vc of variantCodes) {
    if (typeof vc !== "string" || !vc) continue;
    const isMatched = validOfficial.some((oc) => oc === vc || oc.startsWith(`${vc}_`));
    if (isMatched && !matched.includes(vc)) {
      matched.push(vc);
    }
  }
  return matched;
}

export function buildPriceTable(prices) {
  if (!Array.isArray(prices)) return null;
  const termsSet = new Set();
  const careTypesFound = new Set();
  const cells = {};

  for (const p of prices) {
    if (!p || typeof p !== "object") continue;
    const term = Number(p.termMonths);
    const care = p.careType;
    const monthlyFee = p.monthlyFee;

    if (!VALID_TERMS.has(term)) continue;
    if (care !== "visit" && care !== "self") continue;
    if (typeof monthlyFee !== "number" || !Number.isInteger(monthlyFee) || monthlyFee <= 0) continue;

    const cellKey = `general:${term}:${care}`;
    if (!cells[cellKey]) {
      termsSet.add(term);
      careTypesFound.add(care);

      const cell = { monthlyFee };
      if (typeof p.baseFee === "number" && !Number.isNaN(p.baseFee)) {
        cell.listFee = p.baseFee;
      }
      if (typeof p.promoFee === "number" && !Number.isNaN(p.promoFee)) {
        cell.promoFee = p.promoFee;
      }
      if (typeof p.promoMonths === "number" && Number.isInteger(p.promoMonths)) {
        cell.promoMonths = p.promoMonths;
      }
      cells[cellKey] = cell;
    }
  }

  const terms = Array.from(termsSet).sort((a, b) => a - b);
  const careTypes = [];
  if (careTypesFound.has("visit")) {
    careTypes.push({ type: "visit", cycleMonths: 4, label: "방문관리" });
  }
  if (careTypesFound.has("self")) {
    careTypes.push({ type: "self", cycleMonths: 0, label: "자가관리" });
  }

  return {
    terms,
    careTypes,
    cells,
    autoDebitIncluded: false,
    version: 1,
  };
}

export function buildTypeOptionsDoc(officialProduct, variants) {
  const types = Array.isArray(officialProduct?.types) ? officialProduct.types : [];
  const variantCodes = Array.isArray(variants)
    ? variants.map((v) => v?.modelCode).filter((c) => typeof c === "string" && c.length > 0)
    : [];

  const typeOptions = [];
  for (const t of types) {
    if (!t || typeof t !== "object") continue;
    const officialModelCodes = Array.isArray(t.modelCodes)
      ? t.modelCodes.filter((c) => typeof c === "string" && c.length > 0)
      : [];
    const variantModelCodes = matchVariantModelCodes(officialModelCodes, variantCodes);
    const priceTable = buildPriceTable(t.prices);

    if (priceTable && Object.keys(priceTable.cells).length > 0) {
      typeOptions.push({
        typeLabel: typeof t.typeLabel === "string" ? t.typeLabel.slice(0, 40) : null,
        variantModelCodes,
        officialModelCodes,
        priceTable,
      });
    }
  }

  const rawManuals = Array.isArray(officialProduct?.manuals) ? officialProduct.manuals : [];
  const seenUrls = new Set();
  const manuals = [];

  for (const m of rawManuals) {
    if (!m || typeof m !== "object") continue;
    const url = typeof m.url === "string" ? m.url.trim() : "";
    const title = typeof m.title === "string" ? m.title.trim() : "";
    if (!url.startsWith("https://")) continue;
    if (seenUrls.has(url)) continue;
    seenUrls.add(url);

    manuals.push({
      title: title.slice(0, 80),
      url,
    });
    if (manuals.length >= 10) break;
  }

  return {
    typeOptions,
    manuals,
  };
}
