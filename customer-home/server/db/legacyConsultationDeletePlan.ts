export type LegacyDeletePlanResult =
  | { ok: true; ids: string[] }
  | { ok: false; reason: "TOO_MANY" | "EMPTY"; count: number };

export function planLegacyDelete(
  ids: string[],
  maxAllowed: number = 10
): LegacyDeletePlanResult {
  const count = ids.length;
  if (count === 0) {
    return { ok: false, reason: "EMPTY", count: 0 };
  }
  if (count > maxAllowed) {
    return { ok: false, reason: "TOO_MANY", count };
  }
  return { ok: true, ids: Array.from(new Set(ids)) };
}
