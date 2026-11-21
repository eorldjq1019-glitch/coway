import { formatFlagCategory } from "./featureFlagLabels";

// 기능 스위치 화면의 구역 순서(FLAGGROUP1, 사장님 11-21 "목록별로 안 나오면 어디껀지도 모르잖아").
export const FLAG_CATEGORY_ORDER: readonly string[] = ["COMMERCE", "AI_CTI", "PARTNERS", "SHOWROOM", "SYSTEM"];
const OTHER = "OTHER";

export interface FlagGroup<T> {
  category: string;
  label: string;
  flags: T[];
}

export function groupFlagsByCategory<T extends { category?: string | null }>(flags: readonly T[]): FlagGroup<T>[] {
  const byCategory = new Map<string, T[]>();
  for (const flag of flags) {
    const key = flag.category || OTHER;
    const list = byCategory.get(key) ?? [];
    list.push(flag);
    byCategory.set(key, list);
  }
  const known = FLAG_CATEGORY_ORDER.filter((c) => byCategory.has(c));
  const unknown = Array.from(byCategory.keys()).filter((c) => c !== OTHER && !FLAG_CATEGORY_ORDER.includes(c)).sort();
  const order = byCategory.has(OTHER) ? [...known, ...unknown, OTHER] : [...known, ...unknown];
  return order.map((category) => ({
    category,
    label: category === OTHER ? "기타" : formatFlagCategory(category),
    flags: byCategory.get(category) ?? [],
  }));
}
