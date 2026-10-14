import { createHash } from "node:crypto";

export function normalizeContractNo(raw?: string | null): string | null {
  if (typeof raw !== "string") return null;
  const normalized = raw
    .normalize("NFKC")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  if (normalized.length < 6 || normalized.length > 30) return null;
  return normalized;
}

export function contractNoKey(normalized: string): string {
  return createHash("sha256").update(normalized).digest("hex").slice(0, 32);
}

export function contractNoLast4(normalized: string): string {
  return normalized.slice(-4);
}
