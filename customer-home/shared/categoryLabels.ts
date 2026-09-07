export const CATEGORY_LABELS: Record<string, string> = {
  purifier: "정수기",
  air: "공기청정기",
  bidet: "비데",
  mattress: "매트리스",
  softener: "연수기",
  massage: "안마의자",
  onebody: "원바디 매트리스",
  style: "의류청정기",
  "food-waste": "음식물처리기",
  induction: "인덕션",
  humidifier: "가습기",
  dehumidifier: "제습기",
  aircon: "에어컨",
  "bed-frame": "침대프레임",
  "massage-bed": "안마베드",
};

export const CATEGORY_ALIASES: Record<string, string> = {
  "의류관리기": "의류청정기",
  "의류청정": "의류청정기",
};

export function getCategoryLabel(slug: string): string {
  return CATEGORY_LABELS[slug] || slug;
}

export function resolveCategoryAlias(category?: string | null): string {
  if (!category) return "";
  return CATEGORY_ALIASES[category] || category;
}

export function deduplicatePublishedProducts<T extends {
  id: string;
  model: string;
  manufacturerModelNumber?: string | null;
  monthlyFee: number | null;
  rentalPlans?: Record<string, number>;
  source?: string;
  variants?: any[];
}>(prods: T[]): T[] {
  const norm = (s?: string | null) => (s ?? "").replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  const isManifest = (p: T) => p.source === "manifest" || p.id.startsWith("mf-");
  const manifestProds = prods.filter(isManifest);
  const defaultProds = prods.filter((p) => !isManifest(p));

  const hiddenDefaultIds = new Set<string>();

  for (const def of defaultProds) {
    const defCodes = [def.model, def.manufacturerModelNumber].map(norm).filter(Boolean);
    if (defCodes.length === 0) continue;

    const matchedManifest = manifestProds.find((mf) => {
      const mfCodes = [mf.model, mf.manufacturerModelNumber, ...(mf.variants || []).map((v: any) => v.modelCode)].map(norm).filter(Boolean);
      return defCodes.some((dc) => mfCodes.some((mc) => dc === mc || dc.startsWith(mc) || mc.startsWith(dc)));
    });

    if (matchedManifest) {
      hiddenDefaultIds.add(def.id);
      if (def.monthlyFee != null) {
        matchedManifest.monthlyFee = def.monthlyFee;
      }
      if (def.rentalPlans && Object.keys(def.rentalPlans).length > 0) {
        matchedManifest.rentalPlans = { ...def.rentalPlans };
      }
    }
  }

  return prods.filter((p) => !hiddenDefaultIds.has(p.id));
}
