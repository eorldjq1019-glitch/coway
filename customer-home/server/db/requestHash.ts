import { createHash } from "crypto";

function canonicalize(val: unknown): unknown {
  if (val === undefined) return undefined;
  if (val === null || typeof val !== "object") return val;
  if (val instanceof Date) return val.toISOString();
  if (Array.isArray(val)) {
    return val.map(canonicalize);
  }
  const obj = val as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  const sorted: Record<string, unknown> = {};
  for (const k of keys) {
    const v = obj[k];
    if (v !== undefined) {
      sorted[k] = canonicalize(v);
    }
  }
  return sorted;
}

export function requestHash(obj: unknown): string {
  const canon = canonicalize(obj);
  const json = JSON.stringify(canon ?? null);
  return createHash("sha256").update(json).digest("hex");
}
