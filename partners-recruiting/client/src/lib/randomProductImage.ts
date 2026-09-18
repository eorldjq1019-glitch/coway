import manifestData from "../../../shared/productImageManifest.json";
import { getCategoryLabel } from "../../../shared/categoryLabels";

export interface HeroProductCardItem {
  category: string;
  categoryLabel: string;
  productName: string;
  modelCode: string;
  colorName: string;
  imageUrl: string;
  srcSet?: string;
  isFallback?: boolean;
  kind?: "product" | "photo";
}

export const CATEGORY_FAMILY: Record<string, string> = {
  purifier: "water", softener: "water",
  air: "air", humidifier: "air", dehumidifier: "air", aircon: "air",
  bidet: "bath",
  mattress: "sleep", onebody: "sleep", "bed-frame": "sleep",
  massage: "care", "massage-bed": "care",
  induction: "kitchen", "food-waste": "kitchen",
  style: "style",
};

export const FALLBACK_HERO_ITEMS: HeroProductCardItem[] = [
  { category: "purifier", categoryLabel: "정수기", productName: "아이콘 정수기 2", modelCode: "CP-7211N", colorName: "스노우 화이트", imageUrl: "/manus-storage/coway-merit-1.webp", isFallback: true },
  { category: "air", categoryLabel: "공기청정기", productName: "노블 공기청정기", modelCode: "AP-2021A", colorName: "샌드 베이지", imageUrl: "/manus-storage/coway-merit-2.webp", isFallback: true },
  { category: "bidet", categoryLabel: "비데", productName: "룰루 더블케어 비데", modelCode: "BAS38-A", colorName: "화이트", imageUrl: "/manus-storage/coway-merit-3.webp", isFallback: true },
  { category: "mattress", categoryLabel: "매트리스", productName: "비렉스 스마트 매트리스", modelCode: "CMQ-S03", colorName: "그레이", imageUrl: "/manus-storage/coway-merit-4.webp", isFallback: true },
  { category: "massage", categoryLabel: "안마의자", productName: "비렉스 안마베드", modelCode: "MB-01", colorName: "베이지", imageUrl: "/manus-storage/coway-merit-flexible-time_10ecbb24.webp", isFallback: true },
  { category: "water", categoryLabel: "연수기", productName: "클린워셔 연수기", modelCode: "BB-15", colorName: "화이트", imageUrl: "/manus-storage/coway-merit-1.webp", isFallback: true },
];

function createPrng(seedVal: string | number): () => number {
  let h = 1779033703 ^ (typeof seedVal === "number" ? seedVal : 0);
  const s = String(seedVal);
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

export interface PickHeroOptions {
  seed?: string | number;
  excludeCategories?: string[];
  skipSessionStorage?: boolean;
}

export function pickHeroProductImages(
  count: number = 4,
  options?: PickHeroOptions
): HeroProductCardItem[] {
  try {
    const categoriesMap = (manifestData as any)?.categories;
    const baseUrl = (manifestData as any)?.baseUrl || "https://pub-fa95750d40da48a88dbc112bd28afeed.r2.dev";

    if (!categoriesMap || typeof categoriesMap !== "object") {
      return FALLBACK_HERO_ITEMS.slice(0, count);
    }

    const allCategories = Object.keys(categoriesMap);
    if (allCategories.length === 0) {
      return FALLBACK_HERO_ITEMS.slice(0, count);
    }

    let lastCategories: string[] = [];
    if (!options?.skipSessionStorage && typeof window !== "undefined" && window.sessionStorage) {
      try {
        const raw = window.sessionStorage.getItem("partners.heroLastCategories");
        const parsed = raw ? JSON.parse(raw) : null;
        if (Array.isArray(parsed)) lastCategories = parsed;
      } catch {}
    }

    if (options?.excludeCategories) {
      lastCategories = [...lastCategories, ...options.excludeCategories];
    }

    let eligible = allCategories.filter((c) => !lastCategories.includes(c));
    // 후보 부족 시 직전 카테고리 제외 해제
    if (eligible.length < count) eligible = [...allCategories];

    let rand: () => number;
    if (options?.seed !== undefined) {
      rand = createPrng(options.seed);
    } else if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      rand = () => {
        const arr = new Uint32Array(1);
        crypto.getRandomValues(arr);
        return (arr[0] ?? 0) / 4294967296;
      };
    } else {
      rand = Math.random;
    }

    // 후보 카테고리를 family 로 그룹화
    const familyMap = new Map<string, string[]>();
    for (const cat of eligible) {
      const fam = CATEGORY_FAMILY[cat] ?? cat;
      const list = familyMap.get(fam);
      if (list) list.push(cat);
      else familyMap.set(fam, [cat]);
    }

    // family 를 셔플해 count 개 선택
    const families = Array.from(familyMap.keys());
    for (let i = families.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const temp = families[i] ?? "";
      families[i] = families[j] ?? "";
      families[j] = temp;
    }

    // 각 family 안에서 카테고리 1개를 무작위 선택
    const pickedCats: string[] = [];
    for (const fam of families.slice(0, count)) {
      const cats = familyMap.get(fam);
      if (cats && cats.length > 0) {
        const chosen = cats[Math.floor(rand() * cats.length)];
        if (chosen) pickedCats.push(chosen);
      }
    }

    // family 수가 count 보다 적으면 남는 자리는 나머지 카테고리에서(중복 family 허용)
    if (pickedCats.length < count) {
      const remainingCats = eligible.filter((c) => !pickedCats.includes(c));
      for (let i = remainingCats.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        const temp = remainingCats[i] ?? "";
        remainingCats[i] = remainingCats[j] ?? "";
        remainingCats[j] = temp;
      }
      pickedCats.push(...remainingCats.slice(0, count - pickedCats.length));
    }

    const result: HeroProductCardItem[] = [];

    for (const cat of pickedCats) {
      const catObj = categoriesMap[cat];
      const products = catObj?.products || [];
      const imageList: Array<{ modelCode: string; colorName: string; thumb: string; productName: string }> = [];

      for (const prod of products) {
        for (const img of prod.images || []) {
          imageList.push({
            modelCode: img.modelCode || prod.modelCodes?.[0] || "",
            colorName: img.colorName || "",
            thumb: img.thumb || "",
            productName: prod.displayName || prod.name || "",
          });
        }
      }

      if (imageList.length === 0) continue;

      // 파일명에 _bg가 붙은 것은 배경 포함이므로 제외 (단, 모두 _bg인 경우만 허용)
      const nonBg = imageList.filter((img) => !img.thumb.includes("_bg"));
      const cleanImages = nonBg.length > 0 ? nonBg : imageList;

      const pickedImgIdx = Math.floor(rand() * cleanImages.length);
      const chosen = cleanImages[pickedImgIdx];
      if (!chosen) continue;

      result.push({
        category: cat,
        categoryLabel: getCategoryLabel(cat),
        productName: chosen.productName,
        modelCode: chosen.modelCode,
        colorName: chosen.colorName,
        imageUrl: `${baseUrl.replace(/\/$/, "")}/${chosen.thumb.replace(/^\//, "")}`,
        isFallback: false,
      });
    }

    if (!options?.skipSessionStorage && typeof window !== "undefined" && window.sessionStorage) {
      try {
        window.sessionStorage.setItem("partners.heroLastCategories", JSON.stringify(pickedCats));
      } catch {}
    }

    return result.length > 0 ? result : FALLBACK_HERO_ITEMS.slice(0, count);
  } catch {
    return FALLBACK_HERO_ITEMS.slice(0, count);
  }
}
