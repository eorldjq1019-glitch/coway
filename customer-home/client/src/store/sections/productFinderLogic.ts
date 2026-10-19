import { DEFAULT_HOME_LAYOUT, type ProductFinderMap } from "@shared/homeLayout";

export type HouseholdChoice = "1" | "2" | "3+";
export type SpaceChoice = "주방" | "거실" | "욕실" | "침실";
export type NeedChoice = "물" | "공기" | "위생" | "수면" | "요리" | "휴식";

export interface FinderChoices {
  household?: HouseholdChoice;
  space?: SpaceChoice;
  need?: NeedChoice;
}

export const ALL_SPACES: readonly SpaceChoice[] = ["주방", "거실", "욕실", "침실"];
export const ALL_NEEDS: readonly NeedChoice[] = ["물", "공기", "위생", "수면", "요리", "휴식"];

export const NEED_CATEGORY_MAP: Record<NeedChoice, readonly string[]> =
  DEFAULT_HOME_LAYOUT.productFinder.needs as Record<NeedChoice, readonly string[]>;

export const SPACE_CATEGORY_MAP: Record<SpaceChoice, readonly string[]> =
  DEFAULT_HOME_LAYOUT.productFinder.spaces as Record<SpaceChoice, readonly string[]>;

export function getTargetCategories(
  space?: SpaceChoice,
  need?: NeedChoice,
  finder?: ProductFinderMap
): string[] {
  const needsMap = (finder?.needs ?? NEED_CATEGORY_MAP) as Record<string, readonly string[]>;
  const spacesMap = (finder?.spaces ?? SPACE_CATEGORY_MAP) as Record<string, readonly string[]>;
  if (space && need) {
    const needCats = needsMap[need] || [];
    const spaceCats = spacesMap[space] || [];
    return needCats.filter((cat) => spaceCats.includes(cat));
  }
  if (need) {
    return [...(needsMap[need] || [])];
  }
  if (space) {
    return [...(spacesMap[space] || [])];
  }
  return [];
}

export function availableNeeds(
  space: SpaceChoice | undefined,
  products: any[],
  finder?: ProductFinderMap
): NeedChoice[] {
  if (!Array.isArray(products) || products.length === 0) return [];
  const valid = products.filter((p) => p && p.id);

  return ALL_NEEDS.filter((need) => {
    const targetCats = getTargetCategories(space, need, finder);
    if (targetCats.length === 0) return false;
    return valid.some((p) => targetCats.includes(p.category || ""));
  });
}

export function availableSpaces(
  need: NeedChoice | undefined,
  products: any[],
  finder?: ProductFinderMap
): SpaceChoice[] {
  if (!Array.isArray(products) || products.length === 0) return [];
  const valid = products.filter((p) => p && p.id);

  return ALL_SPACES.filter((space) => {
    const targetCats = getTargetCategories(space, need, finder);
    if (targetCats.length === 0) return false;
    return valid.some((p) => targetCats.includes(p.category || ""));
  });
}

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
  needRestVal: string;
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
        [texts.needRestVal as NeedChoice, texts.needRestVal],
      ] as readonly [NeedChoice, string][],
    },
  };
}

export function recommendProducts(
  products: any[],
  choices: FinderChoices = {},
  n = 3,
  finder?: ProductFinderMap
): any[] {
  if (!Array.isArray(products) || products.length === 0) return [];

  const { household, space, need } = choices;
  const validProducts = products.filter((p) => p && p.id);

  if (!household && !space && !need) {
    return validProducts.slice(0, n);
  }

  let candidates: any[];
  if (space || need) {
    const targetCategories = getTargetCategories(space, need, finder);
    if (targetCategories.length === 0) {
      return [];
    }
    candidates = validProducts.filter((p) =>
      targetCategories.includes(p.category || "")
    );
  } else {
    candidates = [...validProducts];
  }

  if (candidates.length === 0) {
    return [];
  }

  const scored = candidates.map((prod) => {
    let score = 0;
    const name = (prod.name || "").toLowerCase();

    if (household === "1") {
      if (
        name.includes("마이한뼘") ||
        name.includes("슬림") ||
        name.includes("미니") ||
        name.includes("콤팩트") ||
        name.includes("1인")
      ) {
        score += 15;
      }
    } else if (household === "3+") {
      if (
        name.includes("대용량") ||
        name.includes("스탠드") ||
        name.includes("패밀리") ||
        name.includes("플러스") ||
        name.includes("트윈")
      ) {
        score += 15;
      }
    }
    return { prod, score };
  });

  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, n).map((s) => s.prod);
}
