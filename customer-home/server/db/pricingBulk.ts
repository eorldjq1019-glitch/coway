import { firestore } from "../_core/firestore.js";
import { PriceTable, Channel, TermMonths, CareType } from "../../shared/pricing.js";
import { saveProductPriceHistory } from "./pricingHistory.js";
import { checkOutdatedLeads } from "./quoteOutdated.js";
import { invalidateCatalogCache } from "./catalogCache.js";
import { captureServerError } from "../_core/monitoring.js";
import { FieldValue } from "firebase-admin/firestore";

export interface ImportPreviewRow {
  rowNum: number; productId: string; channel: Channel; term: TermMonths; careType: CareType;
  monthlyFee: number; autoDebitIncluded: boolean; version?: number; isNew: boolean; oldFee?: number; error?: string;
  widthMm?: number; heightMm?: number; depthMm?: number; firstPurchase?: number; bundle?: number;
}

export interface ImportResult {
  success: boolean; dryRun: boolean; totalRows: number; validCount: number;
  invalidRows: { rowNum: number; reason: string }[];
  newCellsCount: number; changedCellsCount: number; affectedProducts: string[];
}

export async function exportPriceTablesCsv(): Promise<string> {
  const snap = await firestore.collection("products").get();
  const rows: string[] = [
    "\uFEFFproductId,productName,channel,term,careType,monthlyFee,autoDebitIncluded,version,widthMm,heightMm,depthMm,firstPurchase,bundle"
  ];

  for (const doc of snap.docs) {
    const data = doc.data() as any;
    const pt: PriceTable | undefined = data.priceTable;
    if (!pt || !pt.cells) continue;
    const pName = (data.name || doc.id).replace(/,/g, " ");
    const dims = data.dimensions || {};

    for (const [key, cell] of Object.entries(pt.cells)) {
      const parts = key.split(":");
      if (parts.length < 3) continue;
      const [channel, term, careType] = parts;
      const fp = (cell as any).firstPurchase ?? (cell as any).firstPurchaseDiscount ?? "";
      const bd = (cell as any).bundle ?? (cell as any).bundleDiscount ?? "";
      rows.push(`${doc.id},"${pName}",${channel},${term},${careType},${cell.monthlyFee},${(cell as any).autoDebitIncluded ?? false},${pt.version || 1},${dims.widthMm ?? ""},${dims.heightMm ?? ""},${dims.depthMm ?? ""},${fp},${bd}`);
    }
  }

  return rows.join("\n");
}

export function splitCsvLine(line: string): string[] {
  const parts: string[] = [];
  let cur = "", inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
      else inQuotes = !inQuotes;
    } else if (c === ',' && !inQuotes) { parts.push(cur.trim()); cur = ""; }
    else cur += c;
  }
  if (inQuotes) throw new Error("CSV_UNCLOSED_QUOTE");
  parts.push(cur.trim());
  return parts;
}

export async function importPriceTablesCsv(
  csvContent: string,
  dryRun: boolean = true,
  actor: string = "system"
): Promise<ImportResult> {
  const clean = csvContent.replace(/^\uFEFF/, "").trim();
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length <= 1) {
    return { success: true, dryRun, totalRows: 0, validCount: 0, invalidRows: [], newCellsCount: 0, changedCellsCount: 0, affectedProducts: [] };
  }

  const snap = await firestore.collection("products").get();
  const productMap = new Map<string, any>();
  for (const doc of snap.docs) productMap.set(doc.id, doc.data());

  const invalidRows: { rowNum: number; reason: string }[] = [], parsedRows: ImportPreviewRow[] = [];
  const validTerms = new Set([36, 60, 72, 84, 108]);

  for (let i = 1; i < lines.length; i++) {
    const rowNum = i + 1;
    let parts: string[];
    try {
      parts = splitCsvLine(lines[i]);
    } catch {
      invalidRows.push({ rowNum, reason: "CSV 따옴표가 닫히지 않았습니다" });
      continue;
    }
    if (parts.length < 6) {
      invalidRows.push({ rowNum, reason: "열 개수 부족 (최소 6개 필요)" });
      continue;
    }
    const [productId, , channel, termStr, careType, feeStr, autoDebitStr, versionStr, widthStr, heightStr, depthStr, fpStr, bdStr] = parts;

    if (!productMap.has(productId)) {
      invalidRows.push({ rowNum, reason: `존재하지 않는 제품: ${productId}` });
      continue;
    }
    if (channel !== "general" && channel !== "special") {
      invalidRows.push({ rowNum, reason: `유효하지 않은 채널: ${channel}` });
      continue;
    }
    const term = parseInt(termStr, 10) as TermMonths;
    if (!validTerms.has(term)) {
      invalidRows.push({ rowNum, reason: `유효하지 않은 약정개월: ${termStr}` });
      continue;
    }
    if (careType !== "visit" && careType !== "self") {
      invalidRows.push({ rowNum, reason: `유효하지 않은 관리방식: ${careType}` });
      continue;
    }
    const cleanFee = (feeStr ?? "").trim().replace(/,/g, "");
    if (!/^\d+$/.test(cleanFee)) {
      invalidRows.push({ rowNum, reason: `렌탈료는 0~99,999,999 원화 정수여야 합니다 (지수·소수 불가): ${feeStr}` });
      continue;
    }
    const fee = Number(cleanFee);
    if (!Number.isSafeInteger(fee) || fee < 0 || fee > 99_999_999) {
      invalidRows.push({ rowNum, reason: `렌탈료는 0~99,999,999 범위 내 정수여야 합니다: ${feeStr}` });
      continue;
    }

    const currentPt: PriceTable | undefined = productMap.get(productId)?.priceTable;
    const cellKey = `${channel}:${term}:${careType}`;
    const oldCell = currentPt?.cells?.[cellKey];
    const isNew = !oldCell;
    const oldFee = oldCell?.monthlyFee;

    const widthMm = widthStr && parseInt(widthStr, 10) > 0 ? parseInt(widthStr, 10) : undefined;
    const heightMm = heightStr && parseInt(heightStr, 10) > 0 ? parseInt(heightStr, 10) : undefined;
    const depthMm = depthStr && parseInt(depthStr, 10) > 0 ? parseInt(depthStr, 10) : undefined;
    const firstPurchase = fpStr && !isNaN(parseInt(fpStr, 10)) ? parseInt(fpStr, 10) : undefined;
    const bundle = bdStr && !isNaN(parseInt(bdStr, 10)) ? parseInt(bdStr, 10) : undefined;

    parsedRows.push({
      rowNum, productId, channel: channel as Channel, term, careType: careType as CareType,
      monthlyFee: fee, autoDebitIncluded: autoDebitStr === "true",
      version: versionStr ? parseInt(versionStr, 10) : undefined,
      isNew, oldFee, widthMm, heightMm, depthMm, firstPurchase, bundle,
    });
  }

  let newCellsCount = 0, changedCellsCount = 0; const affectedSet = new Set<string>();
  for (const r of parsedRows) {
    if (r.isNew) { newCellsCount++; affectedSet.add(r.productId); }
    else if (r.oldFee !== r.monthlyFee) { changedCellsCount++; affectedSet.add(r.productId); }
  }
  const affectedProducts = Array.from(affectedSet);

  if (dryRun || invalidRows.length > 0) {
    return { success: invalidRows.length === 0, dryRun: true, totalRows: lines.length - 1, validCount: parsedRows.length, invalidRows, newCellsCount, changedCellsCount, affectedProducts };
  }

  const byProduct = new Map<string, ImportPreviewRow[]>();
  for (const r of parsedRows) {
    const list = byProduct.get(r.productId) || [];
    list.push(r);
    byProduct.set(r.productId, list);
  }
  let wrote = 0;
  try {
    for (const [prodId, pRows] of Array.from(byProduct.entries())) {
      const existing = productMap.get(prodId);
      const oldPt: PriceTable = existing?.priceTable || { version: 1, cells: {} };
      const newCells = { ...oldPt.cells };
      for (const r of pRows) {
        const key = `${r.channel}:${r.term}:${r.careType}`;
        newCells[key] = {
          ...newCells[key], monthlyFee: r.monthlyFee,
          ...(r.firstPurchase !== undefined ? { firstPurchase: r.firstPurchase } : {}),
          ...(r.bundle !== undefined ? { bundle: r.bundle } : {}),
        } as any;
      }
      const newVer = await saveProductPriceHistory(prodId, { ...oldPt, cells: newCells }, actor);
      const rowWithDims = pRows.find((r) => r.widthMm || r.heightMm || r.depthMm);
      const dimsUpdate = rowWithDims ? {
        dimensions: {
          ...(existing?.dimensions || {}),
          ...(rowWithDims.widthMm ? { widthMm: rowWithDims.widthMm } : {}),
          ...(rowWithDims.heightMm ? { heightMm: rowWithDims.heightMm } : {}),
          ...(rowWithDims.depthMm ? { depthMm: rowWithDims.depthMm } : {}),
        },
      } : {};
      await firestore.collection("products").doc(prodId).set({ priceTable: { ...oldPt, cells: newCells, version: newVer }, version: FieldValue.increment(1), ...dimsUpdate }, { merge: true });
      wrote++;
    }
  } finally {
    if (wrote > 0) {
      try {
        await invalidateCatalogCache();
      } catch (err) {
        captureServerError(err, { stage: "pricingBulk.invalidateCatalogCache" });
      }
    }
  }

  await checkOutdatedLeads();
  return { success: true, dryRun: false, totalRows: lines.length - 1, validCount: parsedRows.length, invalidRows: [], newCellsCount, changedCellsCount, affectedProducts };
}
