export type ImportRow = { id?: string; name?: string; sceneId?: string; category?: string; tags?: string[] };

export function validateCatalogRows(rows: ImportRow[]) {
  const errors: string[] = [];
  const ids = new Set<string>();
  rows.forEach((row, index) => {
    const line = index + 2;
    if (!row.id?.trim()) errors.push(`${line}행: 제품 ID가 없습니다.`);
    if (!row.name?.trim()) errors.push(`${line}행: 제품명이 없습니다.`);
    if (row.id && ids.has(row.id)) errors.push(`${line}행: 제품 ID가 중복됩니다 (${row.id}).`);
    if (row.id) ids.add(row.id);
    if (row.tags && row.tags.some((tag) => !tag.trim())) errors.push(`${line}행: 빈 태그가 포함되어 있습니다.`);
  });
  return { valid: errors.length === 0, errors, accepted: rows.length - new Set(errors.map((error) => error.split("행:")[0])).size };
}

export function serializeCatalogRows(rows: ImportRow[]) {
  const headers = ["id", "name", "sceneId", "category", "tags"];
  const escape = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  return [headers.join(","), ...rows.map((row) => [row.id, row.name, row.sceneId, row.category, row.tags?.join("|")].map(escape).join(","))].join("\n");
}
