// customer-home/server/officialPrice/parseOfficial.ts
import type { OfficialVipItem } from "./fetchOfficial.js";

export type OfficialParsed = {
  cells: Record<string, number>;
  modelnos: string[];
  conflicts: string[];
};

export function resolveCareType(item: Partial<OfficialVipItem>): "visit" | "self" | "unknown" {
  const usetp = typeof item?.usetp === "string" ? item.usetp.trim().toUpperCase() : "";
  if (usetp === "B" || usetp === "E") {
    return "visit";
  }
  if (usetp === "G") {
    return "self";
  }
  return "unknown";
}

export function parseOfficial(vipList: any[]): OfficialParsed {
  const modelSet = new Set<string>();
  const keyValues = new Map<string, Set<number>>();

  if (Array.isArray(vipList)) {
    for (const item of vipList) {
      if (!item || String(item.contractid) !== "2") {
        continue;
      }

      const modelno = typeof item.modelno === "string" ? item.modelno.trim() : "";
      if (modelno) {
        modelSet.add(modelno);
      }

      const rawAmt = item.orgmonthamt;
      const amt =
        typeof rawAmt === "number"
          ? rawAmt
          : parseInt(String(rawAmt || "").replace(/,/g, ""), 10);

      if (!Number.isSafeInteger(amt) || amt <= 0) {
        continue;
      }

      const term = String(item.usedutymonth || "").trim();
      if (!term) {
        continue;
      }

      const care = resolveCareType(item);
      const key = `general:${term}:${care}`;

      if (!keyValues.has(key)) {
        keyValues.set(key, new Set());
      }
      keyValues.get(key)!.add(amt);
    }
  }

  const cells: Record<string, number> = {};
  const conflicts: string[] = [];

  for (const [key, valSet] of Array.from(keyValues.entries())) {
    if (valSet.size > 1) {
      conflicts.push(key);
    } else {
      cells[key] = Array.from(valSet)[0] as number;
    }
  }

  return {
    cells,
    modelnos: Array.from(modelSet),
    conflicts,
  };
}
