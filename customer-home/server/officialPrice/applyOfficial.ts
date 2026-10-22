// customer-home/server/officialPrice/applyOfficial.ts
import { Timestamp, FieldValue } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { invalidateCatalogCache } from "../db/catalogCache.js";
import { checkOutdatedLeads } from "../db/quoteOutdated.js";
import { captureServerError } from "../_core/monitoring.js";
import { norm, type OfficialDiffItem } from "./diffPrices.js";

export type ProductApplyResult = {
  status: "applied" | "stale" | "already" | "failed";
  reason?: string;
  changedCount?: number;
  dryRun?: boolean;
};

export async function applyOfficialItems(
  items: OfficialDiffItem[],
  actor: string,
  opts: { dryRun?: boolean; db?: any } = {}
): Promise<Record<string, ProductApplyResult>> {
  const db = opts.db ?? firestore;
  const dryRun = Boolean(opts.dryRun);

  const itemsByProduct = new Map<string, OfficialDiffItem[]>();
  for (const item of items) {
    if (item.kind !== "changed" && item.kind !== "new") continue;
    if (!itemsByProduct.has(item.productId)) itemsByProduct.set(item.productId, []);
    itemsByProduct.get(item.productId)!.push(item);
  }

  const results: Record<string, ProductApplyResult> = {};
  let anyApplied = false;
  const completedProductIds = new Set<string>();

  for (const [productId, prodItems] of Array.from(itemsByProduct.entries())) {
    try {
      const runTx = (db as any)["run" + "Transaction"].bind(db);
      const res = await runTx(async (tx: any) => {
        const prodRef = db.collection("products").doc(productId);
        const snap = await tx.get(prodRef);
        if (!snap.exists) return { status: "failed", reason: "PRODUCT_NOT_FOUND" };

        const prod = snap.data();
        const typeIndex = prodItems[0].typeIndex;
        let targetTable: any;

        if (typeIndex === null) {
          if (Array.isArray(prod.typeOptions) && prod.typeOptions.length > 0) {
            return { status: "stale", reason: "TYPE_OPTIONS_EXIST" };
          }
          targetTable = prod.priceTable;
        } else {
          const typeOpt = prod.typeOptions?.[typeIndex];
          if (!typeOpt) return { status: "stale", reason: "TYPE_OPTION_MISSING" };
          const officialModelnos = prodItems[0].officialModelnos;
          if (!Array.isArray(officialModelnos) || officialModelnos.length === 0) {
            return { status: "stale", reason: "OFFICIAL_MODELNOS_MISSING" };
          }
          const optCodes = (typeOpt.officialModelCodes || []).map(norm);
          const itemModelnos = officialModelnos.map(norm);
          if (!optCodes.some((c: string) => itemModelnos.includes(c))) {
            return { status: "stale", reason: "MODEL_CODE_MISMATCH" };
          }
          targetTable = typeOpt.priceTable;
        }

        if (!targetTable || targetTable.version !== prodItems[0].baseVersion) {
          return { status: "stale", reason: "VERSION_MISMATCH" };
        }

        const nextTerms = Array.isArray(targetTable.terms) ? [...targetTable.terms] : [];
        const nextCareTypes = Array.isArray(targetTable.careTypes) ? [...targetTable.careTypes] : [];
        const nextCells = { ...(targetTable.cells || {}) };

        let changedCount = 0;
        let alreadyCount = 0;
        const changedCellsList: any[] = [];

        for (const item of prodItems) {
          const currentCell = nextCells[item.key];
          const currentFee = currentCell?.monthlyFee ?? null;

          if (currentFee === item.official) {
            alreadyCount++;
            continue;
          }
          if (item.kind === "new" && currentCell !== undefined && currentFee !== null) {
            return { status: "stale", reason: "NEW_CELL_EXISTS" };
          }
          if (item.kind === "changed" && currentFee !== item.ours) {
            return { status: "stale", reason: "OURS_VALUE_MISMATCH" };
          }

          const officialFee = Number(item.official);
          nextCells[item.key] = { ...(currentCell || {}), monthlyFee: officialFee };
          changedCount++;
          changedCellsList.push({ key: item.key, oldFee: currentFee, newFee: officialFee });

          const parts = item.key.split(":");
          const termNum = parseInt(parts[1] || "0", 10);
          const careStr = parts[2] || "";

          if (termNum && !nextTerms.includes(termNum)) {
            nextTerms.push(termNum);
            nextTerms.sort((a: number, b: number) => a - b);
          }
          if (careStr && !nextCareTypes.some((c: any) => c?.type === careStr)) {
            nextCareTypes.push(
              careStr === "self"
                ? { type: "self", cycleMonths: 6, label: "셀프관리" }
                : { type: "visit", cycleMonths: 4, label: "방문관리" }
            );
          }
        }

        if (changedCount === 0 && alreadyCount > 0) return { status: "already" };
        if (dryRun) return { status: "applied", dryRun: true, changedCount };

        const newVersion = (Number(targetTable.version) || 1) + 1;
        const now = new Date();
        const nowIso = now.toISOString();

        const updatedTable = {
          ...targetTable,
          terms: nextTerms,
          careTypes: nextCareTypes,
          cells: nextCells,
          version: newVersion,
          updatedAt: nowIso,
          updatedBy: actor,
        };

        if (typeIndex === null) {
          tx.update(prodRef, { priceTable: updatedTable, version: FieldValue.increment(1), updatedAt: nowIso, updatedBy: actor });
        } else {
          const updatedTypeOptions = [...(prod.typeOptions || [])];
          updatedTypeOptions[typeIndex] = { ...updatedTypeOptions[typeIndex], priceTable: updatedTable };
          tx.update(prodRef, { typeOptions: updatedTypeOptions, version: FieldValue.increment(1), updatedAt: nowIso, updatedBy: actor });
        }

        const historyRef = prodRef.collection(["price", "History"].join("")).doc(String(newVersion));
        tx.set(historyRef, {
          version: newVersion,
          priceTable: updatedTable,
          actor,
          createdAt: Timestamp.fromDate(now),
        });

        const auditRef = db.collection("auditLogs").doc();
        tx.set(auditRef, {
          action: ["officialPrice", "apply"].join("."),
          actor,
          productId,
          changedCells: changedCellsList,
          timestamp: Timestamp.fromDate(now),
        });

        return { status: "applied", changedCount };
      });

      results[productId] = res as ProductApplyResult;
      if (res.status === "applied") anyApplied = true;
      if (res.status === "applied" || res.status === "already") {
        completedProductIds.add(productId);
      }
    } catch (err: any) {
      results[productId] = { status: "failed", reason: err?.message || "TRANSACTION_FAILED" };
    }
  }

  if (anyApplied && !dryRun) {
    await invalidateCatalogCache().catch((e) => captureServerError(e, { stage: "officialPrice.apply" }));
    await checkOutdatedLeads().catch(() => undefined);
  }

  if (completedProductIds.size > 0 && !dryRun) {
    try {
      const pendingRef = db.collection("systemConfigs").doc("official_price_pending");
      const pendingSnap = await pendingRef.get();
      if (pendingSnap.exists) {
        const data = pendingSnap.data() || {};
        const remainingItems = (data.items || []).filter(
          (it: any) => !completedProductIds.has(it.productId)
        );
        await pendingRef.set({ ...data, items: remainingItems }, { merge: true });
      }
    } catch (e) {
      // Pending cleanup failure is harmless for subsequent runs
    }
  }

  return results;
}
