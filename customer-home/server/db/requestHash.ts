import { createHash, createHmac } from "crypto";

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
  const key = process.env["SENSITIVE_ENVELOPE_KEY"];
  if (!key) {
    throw new Error("SENSITIVE_ENVELOPE_KEY missing for requestHash");
  }
  const canon = canonicalize(obj);
  const json = JSON.stringify(canon ?? null);
  const derivedKey = createHash("sha256").update(`${key}:requestHash`).digest();
  return createHmac("sha256", derivedKey).update(json).digest("hex");
}

