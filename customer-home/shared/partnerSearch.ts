/**
 * 수기등록 화면에서 추천인 파트너를 고르기 위한 검색.
 *
 * 사장님 요구: 파트너스 코드뿐 아니라 **이름으로도** 찾을 수 있어야 하고,
 * 동명이인이면 `이름 · 코드`로 나열해 고르게 한다.
 */
export interface PartnerSearchRow {
  code: string;
  ownerName: string | null;
  label: string | null;
  enabled: boolean;
}

export interface PartnerSearchResult extends PartnerSearchRow {
  /** 같은 이름이 둘 이상이라 코드까지 봐야 구분되는 경우 */
  isAmbiguous: boolean;
  /** 화면에 그대로 찍는 문구 */
  displayLabel: string;
}

function norm(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase().replace(/\s+/g, "");
}

/**
 * 이름 또는 코드에 검색어가 들어간 파트너를 찾는다.
 *
 * 비활성 파트너는 기본으로 제외한다. 이미 그만둔 사람에게 커미션이 붙으면
 * 정산에서 되돌리기 어렵기 때문이다.
 */
export function searchPartnerRows(
  rows: PartnerSearchRow[],
  query: string,
  opts: { includeDisabled?: boolean; limit?: number } = {},
): PartnerSearchResult[] {
  const q = norm(query);
  const limit = opts.limit ?? (q ? 20 : 10);

  const pool = opts.includeDisabled ? rows : rows.filter((r) => r.enabled);
  const matched = q
    ? pool.filter((r) => norm(r.ownerName).includes(q) || norm(r.code).includes(q))
    : pool;

  // 이름이 겹치는지는 검색 결과 안이 아니라 **전체 목록** 기준으로 본다.
  // 결과에 한 명만 나왔어도 같은 이름이 또 있으면 코드를 보여 줘야 한다.
  const nameCounts = new Map<string, number>();
  for (const r of pool) {
    const key = norm(r.ownerName);
    if (!key) continue;
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }

  return matched
    .sort((a, b) => {
      if (q) {
        // 코드가 정확히 일치하면 맨 위로.
        const aExact = norm(a.code) === q ? 0 : 1;
        const bExact = norm(b.code) === q ? 0 : 1;
        if (aExact !== bExact) return aExact - bExact;
      }
      return (a.ownerName ?? a.code).localeCompare(b.ownerName ?? b.code, "ko");
    })
    .slice(0, limit)
    .map((r) => {
      const isAmbiguous = (nameCounts.get(norm(r.ownerName)) ?? 0) > 1;
      const name = r.ownerName?.trim() || "이름 없음";
      return {
        ...r,
        isAmbiguous,
        // 동명이인이 아니어도 코드는 함께 보여 준다. 잘못 고르면 남의 돈이 된다.
        displayLabel: `${name} · ${r.code}`,
      };
    });
}
