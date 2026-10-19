export type SectionId =
  | "hero"
  | "categoryShortcuts"
  | "best"
  | "recommend"
  | "productFinder"
  | "review"
  | "video"
  | "benefit"
  | "quickConsult";

export const ALL_SECTION_IDS: readonly SectionId[] = [
  "hero",
  "categoryShortcuts",
  "best",
  "recommend",
  "productFinder",
  "review",
  "video",
  "benefit",
  "quickConsult",
] as const;

export interface HomeLayoutSection {
  id: SectionId;
  visible: boolean;
}

export interface CategoryShortcutGroup {
  name: string;
  subCategories: string[];
  fallbackQuery: string;
}

export interface ProductFinderMap {
  needs: Record<string, readonly string[]>;
  spaces: Record<string, readonly string[]>;
}

export interface HomeLayout {
  version: number;
  sections: HomeLayoutSection[];
  categoryShortcuts: CategoryShortcutGroup[];
  recommendProductIds: string[];
  productFinder: ProductFinderMap;
}

export const DEFAULT_HOME_LAYOUT: HomeLayout = {
  version: 1,
  sections: [
    { id: "hero", visible: true },
    { id: "categoryShortcuts", visible: true },
    { id: "best", visible: true },
    { id: "recommend", visible: true },
    { id: "productFinder", visible: true },
    { id: "review", visible: true },
    { id: "video", visible: true },
    { id: "benefit", visible: true },
    { id: "quickConsult", visible: true },
  ],
  categoryShortcuts: [
    { name: "정수기·연수기", subCategories: ["정수기", "연수기"], fallbackQuery: "정수기" },
    { name: "공기청정기", subCategories: ["공기청정기", "가습기", "제습기", "에어컨"], fallbackQuery: "공기청정기" },
    { name: "비데·의류청정기", subCategories: ["비데", "의류청정기"], fallbackQuery: "비데" },
    { name: "매트리스·침대", subCategories: ["매트리스", "침대프레임", "원바디 매트리스"], fallbackQuery: "매트리스" },
    { name: "주방가전", subCategories: ["인덕션", "음식물처리기"], fallbackQuery: "주방가전" },
    { name: "안마베드", subCategories: ["안마베드"], fallbackQuery: "안마베드" },
  ],
  recommendProductIds: [],
  productFinder: {
    needs: {
      물: ["정수기", "연수기"],
      공기: ["공기청정기", "가습기", "제습기", "에어컨"],
      위생: ["비데", "의류청정기"],
      수면: ["매트리스", "침대프레임", "원바디 매트리스"],
      요리: ["인덕션", "음식물처리기", "전기레인지"],
      휴식: ["안마의자", "안마베드"],
    },
    spaces: {
      주방: ["정수기", "인덕션", "음식물처리기", "전기레인지"],
      거실: ["공기청정기", "제습기", "에어컨", "안마의자", "안마베드", "가습기"],
      욕실: ["비데", "연수기"],
      침실: ["매트리스", "침대프레임", "원바디 매트리스", "가습기", "공기청정기", "의류청정기"],
    },
  },
};

function cloneDefaultHomeLayout(): HomeLayout {
  return JSON.parse(JSON.stringify(DEFAULT_HOME_LAYOUT));
}

export function normalizeHomeLayout(raw?: unknown): HomeLayout {
  if (!raw || typeof raw !== "object") return cloneDefaultHomeLayout();

  const r = raw as Partial<HomeLayout>;
  const sections: HomeLayoutSection[] = [];
  const seenIds = new Set<SectionId>();

  if (Array.isArray(r.sections)) {
    for (const item of r.sections) {
      if (item && typeof item === "object" && typeof item.id === "string") {
        if (ALL_SECTION_IDS.includes(item.id as SectionId)) {
          const id = item.id as SectionId;
          if (!seenIds.has(id)) {
            seenIds.add(id);
            sections.push({ id, visible: item.visible !== false });
          }
        }
      }
    }
  }

  for (let i = 0; i < ALL_SECTION_IDS.length; i++) {
    const id = ALL_SECTION_IDS[i];
    if (!seenIds.has(id)) {
      seenIds.add(id);
      let insertIndex = 0;
      for (let j = i - 1; j >= 0; j--) {
        const foundIdx = sections.findIndex((s) => s.id === ALL_SECTION_IDS[j]);
        if (foundIdx !== -1) {
          insertIndex = foundIdx + 1;
          break;
        }
      }
      sections.splice(insertIndex, 0, { id, visible: true });
    }
  }

  const heroIdx = sections.findIndex((s) => s.id === "hero");
  if (heroIdx > 0) {
    const [heroSec] = sections.splice(heroIdx, 1);
    sections.unshift(heroSec);
  }

  const qcSec = sections.find((s) => s.id === "quickConsult");
  if (qcSec) qcSec.visible = true;

  let shortcuts: CategoryShortcutGroup[] = [];
  if (Array.isArray(r.categoryShortcuts)) {
    for (const sc of r.categoryShortcuts) {
      if (sc && typeof sc.name === "string" && sc.name.trim() !== "") {
        if (Array.isArray(sc.subCategories) && typeof sc.fallbackQuery === "string") {
          shortcuts.push({
            name: sc.name.trim(),
            subCategories: sc.subCategories.filter((c): c is string => typeof c === "string"),
            fallbackQuery: sc.fallbackQuery.trim(),
          });
        }
      }
    }
  }

  if (shortcuts.length < 4) shortcuts = cloneDefaultHomeLayout().categoryShortcuts;
  else if (shortcuts.length > 8) shortcuts = shortcuts.slice(0, 8);

  const recommendProductIds = Array.isArray(r.recommendProductIds)
    ? r.recommendProductIds
        .filter((id): id is string => typeof id === "string" && id.trim() !== "")
        .slice(0, 8)
    : [];

  let productFinder = cloneDefaultHomeLayout().productFinder;
  if (r.productFinder && typeof r.productFinder === "object") {
    const { needs: rawNeeds, spaces: rawSpaces } = r.productFinder;
    if (rawNeeds && typeof rawNeeds === "object" && rawSpaces && typeof rawSpaces === "object") {
      const needs: Record<string, readonly string[]> = {};
      for (const [k, v] of Object.entries(rawNeeds)) {
        if (Array.isArray(v)) needs[k] = v.filter((c): c is string => typeof c === "string");
      }
      const spaces: Record<string, readonly string[]> = {};
      for (const [k, v] of Object.entries(rawSpaces)) {
        if (Array.isArray(v)) spaces[k] = v.filter((c): c is string => typeof c === "string");
      }
      if (Object.keys(needs).length > 0 && Object.keys(spaces).length > 0) {
        productFinder = { needs, spaces };
      }
    }
  }

  return {
    version: typeof r.version === "number" ? r.version : 1,
    sections,
    categoryShortcuts: shortcuts,
    recommendProductIds,
    productFinder,
  };
}
