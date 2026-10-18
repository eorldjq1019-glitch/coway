export interface ProductSearchItem {
  id: string;
  name: string;
  model?: string | null;
  monthlyFee?: number | null;
}

function norm(val: string | null | undefined): string {
  return (val ?? "").trim().toLowerCase().replace(/\s+/g, "");
}

/**
 * 제품 목록에서 검색어로 필터링 및 정렬.
 * - 공백·대소문자 무시
 * - 이름·model·id 부분 일치
 * - 이름 시작 일치 우선 정렬 후 이름순
 * - 빈 검색어면 처음 limit 개(이름순)
 */
export function searchProducts<T extends ProductSearchItem>(
  list: T[],
  query: string,
  limit = 20,
): T[] {
  const q = norm(query);
  if (!q) {
    return list
      .slice()
      .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? "", "ko"))
      .slice(0, limit);
  }

  const matched = list.filter(
    (p) =>
      norm(p.name).includes(q) ||
      norm(p.model).includes(q) ||
      norm(p.id).includes(q),
  );

  return matched
    .sort((a, b) => {
      const aStarts = norm(a.name).startsWith(q) ? 0 : 1;
      const bStarts = norm(b.name).startsWith(q) ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
      return (a.name ?? "").localeCompare(b.name ?? "", "ko");
    })
    .slice(0, limit);
}
