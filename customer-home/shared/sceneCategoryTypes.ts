import { z } from "zod";

export const sceneCategorySchema = z.object({
  slug: z.string().regex(/^[a-z][a-z0-9-]{1,40}$/),
  label: z.string().trim().min(1).max(30),
  order: z.number().int().min(0),
  active: z.boolean(),
});

export type SceneCategory = z.infer<typeof sceneCategorySchema>;

export interface CodeCategoryItem {
  slug: string;
  label?: string;
  order?: number;
  active?: boolean;
}

/**
 * 코드 상수(ROOM_ANCHORS 유래)와 DB 행을 병합한다.
 * DB에 없는 코드 카테고리도 결과에 포함되며, DB 행이 코드 설정을 덮어쓴다.
 */
export function mergeCategories(
  codeSlugs: (string | CodeCategoryItem)[],
  dbRows: SceneCategory[] = [],
  slugLabels?: Record<string, string>,
): SceneCategory[] {
  const dbMap = new Map<string, SceneCategory>();
  for (const row of dbRows) {
    dbMap.set(row.slug, row);
  }

  const result: SceneCategory[] = [];
  const seen = new Set<string>();

  codeSlugs.forEach((item, index) => {
    const slug = typeof item === "string" ? item : item.slug;
    if (seen.has(slug)) return;
    seen.add(slug);

    const dbRow = dbMap.get(slug);
    if (dbRow) {
      result.push(dbRow);
    } else {
      const label = (typeof item === "object" ? item.label : undefined) ?? slugLabels?.[slug] ?? slug;
      const order = (typeof item === "object" ? item.order : undefined) ?? (index + 1) * 10;
      result.push({
        slug,
        label,
        order,
        active: true,
      });
    }
  });

  for (const row of dbRows) {
    if (!seen.has(row.slug)) {
      seen.add(row.slug);
      result.push(row);
    }
  }

  return result.sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));
}

/**
 * 주거형별 배경 존재 여부를 검사한다.
 * 단일 주거형 id 전달 시 boolean, 주거형 배열 전달 시 Record<string, boolean> 반환.
 */
export function hasBackground(
  housingId: string,
  slug: string,
  validRoomKeys: Set<string> | readonly string[] | string[],
): boolean;
export function hasBackground(
  housingIds: readonly string[] | string[],
  slug: string,
  validRoomKeys: Set<string> | readonly string[] | string[],
): Record<string, boolean>;
export function hasBackground(
  housingIds: string | readonly string[] | string[],
  slug: string,
  validRoomKeys: Set<string> | readonly string[] | string[],
): boolean | Record<string, boolean> {
  const keySet = validRoomKeys instanceof Set ? validRoomKeys : new Set(validRoomKeys);
  if (typeof housingIds === "string") {
    return keySet.has(`${housingIds}-${slug}`);
  }
  const result: Record<string, boolean> = {};
  for (const h of housingIds) {
    result[h] = keySet.has(`${h}-${slug}`);
  }
  return result;
}
