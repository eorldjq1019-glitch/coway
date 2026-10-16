export type HouseholdChoice = "1" | "2" | "3+";
export type SpaceChoice = "주방" | "거실" | "욕실" | "침실";
export type NeedChoice = "물" | "공기" | "위생" | "수면" | "요리";

export interface FinderChoices {
  household?: HouseholdChoice;
  space?: SpaceChoice;
  need?: NeedChoice;
}

export const NEED_CATEGORY_MAP: Record<NeedChoice, string[]> = {
  물: ["정수기", "연수기"],
  공기: ["공기청정기", "가습기", "제습기", "에어컨"],
  위생: ["비데", "의류청정기"],
  수면: ["매트리스", "침대프레임", "원바디 매트리스", "안마베드"],
  요리: ["인덕션", "음식물처리기", "전기레인지"],
};

export const SPACE_CATEGORY_MAP: Record<SpaceChoice, string[]> = {
  주방: ["정수기", "인덕션", "음식물처리기", "전기레인지"],
  거실: ["공기청정기", "안마베드", "에어컨", "제습기"],
  욕실: ["비데", "연수기"],
  침실: ["매트리스", "침대프레임", "원바디 매트리스", "가습기", "공기청정기"],
};

export interface FinderOptionGroup<T> {
  label: string;
  options: readonly [T, string][];
}

export function buildFinderGroups(texts: {
  householdLabel: string;
  household1: string;
  household2: string;
  household3Plus: string;
  spaceLabel: string;
  spaceKitchenVal: string;
  spaceLivingVal: string;
  spaceBathroomVal: string;
  spaceBedroomVal: string;
  needLabel: string;
  needWaterVal: string;
  needAirVal: string;
  needHygieneVal: string;
  needSleepVal: string;
  needCookVal: string;
}) {
  return {
    household: {
      label: texts.householdLabel,
      options: [
        ["1", texts.household1],
        ["2", texts.household2],
        ["3+", texts.household3Plus],
      ] as readonly [HouseholdChoice, string][],
    },
    space: {
      label: texts.spaceLabel,
      options: [
        [texts.spaceKitchenVal as SpaceChoice, texts.spaceKitchenVal],
        [texts.spaceLivingVal as SpaceChoice, texts.spaceLivingVal],
        [texts.spaceBathroomVal as SpaceChoice, texts.spaceBathroomVal],
        [texts.spaceBedroomVal as SpaceChoice, texts.spaceBedroomVal],
      ] as readonly [SpaceChoice, string][],
    },
    need: {
      label: texts.needLabel,
      options: [
        [texts.needWaterVal as NeedChoice, texts.needWaterVal],
        [texts.needAirVal as NeedChoice, texts.needAirVal],
        [texts.needHygieneVal as NeedChoice, texts.needHygieneVal],
        [texts.needSleepVal as NeedChoice, texts.needSleepVal],
        [texts.needCookVal as NeedChoice, texts.needCookVal],
      ] as readonly [NeedChoice, string][],
    },
  };
}

export function recommendProducts(
  products: any[],
  choices: FinderChoices = {},
  n = 3
): any[] {
  if (!Array.isArray(products) || products.length === 0) return [];

  const { household, space, need } = choices;
  if (!household && !space && !need) {
    return products.filter((p) => p && p.id).slice(0, n);
  }

  const needCategories = need ? (NEED_CATEGORY_MAP[need] || []) : [];
  const spaceCategories = space ? (SPACE_CATEGORY_MAP[space] || []) : [];

  const scored = products
    .filter((p) => p && p.id)
    .map((prod) => {
      let score = 0;
      const cat = prod.category || "";
      const name = (prod.name || "").toLowerCase();

      if (need) {
        if (needCategories.includes(cat)) score += 100;
        else score -= 1000;
      }
      if (space && spaceCategories.includes(cat)) score += 20;

      if (household === "1") {
        if (name.includes("마이한뼘") || name.includes("슬림") || name.includes("미니") || name.includes("콤팩트") || name.includes("1인")) {
          score += 15;
        }
      } else if (household === "3+") {
        if (name.includes("대용량") || name.includes("스탠드") || name.includes("패밀리") || name.includes("플러스") || name.includes("트윈")) {
          score += 15;
        }
      }
      return { prod, score };
    });

  let candidates = scored;
  if (need) {
    const matchedOnly = scored.filter((s) => s.score >= 0);
    if (matchedOnly.length > 0) candidates = matchedOnly;
  }
  candidates.sort((a, b) => b.score - a.score);

  const seen = new Set<string>();
  const result: any[] = [];
  for (const { prod } of candidates) {
    if (!seen.has(prod.id)) {
      seen.add(prod.id);
      result.push(prod);
      if (result.length >= n) break;
    }
  }

  if (result.length < n) {
    for (const p of products) {
      if (p && p.id && !seen.has(p.id)) {
        seen.add(p.id);
        result.push(p);
        if (result.length >= n) break;
      }
    }
  }
  return result.slice(0, n);
}
