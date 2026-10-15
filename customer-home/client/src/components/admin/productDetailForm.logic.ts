export const MAX_DETAIL_IMAGES = 30;
export const MAX_SPEC_ROWS = 60;
export const SPEC_LABEL_MAX = 40;
export const SPEC_VALUE_MAX = 200;

export interface SpecTableRow {
  label: string;
  value: string;
}

export function moveItem<T>(list: T[], index: number, direction: "up" | "down"): T[] {
  if (!Array.isArray(list)) return [];
  const next = [...list];
  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= next.length || index < 0 || index >= next.length) {
    return next;
  }
  const temp = next[index];
  next[index] = next[targetIndex];
  next[targetIndex] = temp;
  return next;
}

export function clampDetailImages(list: string[]): string[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((url): url is string => typeof url === "string" && url.trim().startsWith("https://"))
    .map((url) => url.trim())
    .slice(0, MAX_DETAIL_IMAGES);
}

export function normalizeSpecs(rows: SpecTableRow[]): SpecTableRow[] {
  if (!Array.isArray(rows)) return [];
  return rows
    .map((r) => ({
      label: (r?.label ?? "").trim().slice(0, SPEC_LABEL_MAX),
      value: (r?.value ?? "").trim().slice(0, SPEC_VALUE_MAX),
    }))
    .filter((r) => r.label.length > 0 && r.value.length > 0)
    .slice(0, MAX_SPEC_ROWS);
}
