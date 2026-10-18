// customer-home/server/officialPrice/diffPrices.ts
import type { OfficialParsed } from "./parseOfficial.js";

export type OfficialDiffKind =
  | "changed"
  | "new"
  | "missing"
  | "unknown_care"
  | "conflict"
  | "term_unsupported";

export type OfficialDiffItem = {
  productId: string;
  typeIndex: number | null;
  prdno: number;
  key: string;
  ours: number | null;
  official: number | null;
  kind: OfficialDiffKind;
  baseVersion: number;
  officialModelnos?: string[];
};

export type DiffResult = {
  items: OfficialDiffItem[];
  fetchErrors: string[];
};

const SUPPORTED_TERMS = new Set([36, 60, 72, 84, 108]);

export function norm(str: string): string {
  return str.trim().toUpperCase().replace(/\s+/g, "");
}

export function diffPrices(
  product: any,
  official: OfficialParsed,
  mapping: { prdno: number; models: string[] }
): DiffResult {
  const officialModelnos = Array.isArray(official.modelnos) ? [...official.modelnos] : [];
  const officialNorm = new Set(officialModelnos.map(norm));
  const mappingNorm = (mapping.models || []).map(norm);

  const hasOverlap = mappingNorm.some((m) => officialNorm.has(m));
  if (!hasOverlap) {
    return { items: [], fetchErrors: ["모델 불일치"] };
  }

  let typeIndex: number | null = null;
  let targetTable = product?.priceTable;

  if (Array.isArray(product?.typeOptions) && product.typeOptions.length > 0) {
    const matchingIndices: number[] = [];
    product.typeOptions.forEach((opt: any, idx: number) => {
      const optCodes = (opt?.officialModelCodes || []).map(norm);
      if (optCodes.some((c: string) => officialNorm.has(c))) {
        matchingIndices.push(idx);
      }
    });

    if (matchingIndices.length === 0) {
      return { items: [], fetchErrors: ["유형 불일치"] };
    }
    if (matchingIndices.length > 1) {
      return { items: [], fetchErrors: ["유형 모호"] };
    }

    typeIndex = matchingIndices[0];
    targetTable = product.typeOptions[typeIndex]?.priceTable;
  }

  const baseVersion = Number(targetTable?.version) || 1;
  const ourCells = targetTable?.cells || {};
  const items: OfficialDiffItem[] = [];
  const seenKeys = new Set<string>();

  for (const key of official.conflicts || []) {
    seenKeys.add(key);
    const ours = ourCells[key]?.monthlyFee ?? null;
    items.push({
      productId: product.id,
      typeIndex,
      prdno: mapping.prdno,
      key,
      ours,
      official: null,
      kind: "conflict",
      baseVersion,
      officialModelnos,
    });
  }

  for (const [key, officialAmt] of Object.entries(official.cells || {})) {
    seenKeys.add(key);
    const parts = key.split(":");
    const term = parseInt(parts[1] || "0", 10);
    const care = parts[2] || "";
    const ours = ourCells[key]?.monthlyFee ?? null;

    if (care === "unknown") {
      items.push({
        productId: product.id,
        typeIndex,
        prdno: mapping.prdno,
        key,
        ours,
        official: officialAmt,
        kind: "unknown_care",
        baseVersion,
        officialModelnos,
      });
    } else if (!SUPPORTED_TERMS.has(term)) {
      items.push({
        productId: product.id,
        typeIndex,
        prdno: mapping.prdno,
        key,
        ours,
        official: officialAmt,
        kind: "term_unsupported",
        baseVersion,
        officialModelnos,
      });
    } else if (ours === null) {
      items.push({
        productId: product.id,
        typeIndex,
        prdno: mapping.prdno,
        key,
        ours: null,
        official: officialAmt,
        kind: "new",
        baseVersion,
        officialModelnos,
      });
    } else if (ours !== officialAmt) {
      items.push({
        productId: product.id,
        typeIndex,
        prdno: mapping.prdno,
        key,
        ours,
        official: officialAmt,
        kind: "changed",
        baseVersion,
        officialModelnos,
      });
    }
  }

  for (const [key, cell] of Object.entries(ourCells)) {
    if (seenKeys.has(key)) continue;
    if (!key.startsWith("general:")) continue;
    const ours = (cell as any)?.monthlyFee ?? null;
    items.push({
      productId: product.id,
      typeIndex,
      prdno: mapping.prdno,
      key,
      ours,
      official: null,
      kind: "missing",
      baseVersion,
      officialModelnos,
    });
  }

  return { items, fetchErrors: [] };
}
