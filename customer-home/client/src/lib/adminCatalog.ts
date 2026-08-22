export type CatalogSceneId = "exterior" | "entry" | "living" | "bedroom" | "bathroom" | "kitchen";
export type CatalogBreakpoint = "desktop" | "tablet" | "mobile";

export type CatalogPosition = {
  desktop: { left: number; top: number };
  tablet: { left: number; top: number };
  mobile: { left: number; top: number };
};

export type CatalogProduct = {
  id: string;
  sceneId: CatalogSceneId;
  name: string;
  category: string;
  tags?: string[];
  model: string;
  manufacturerModelNumber?: string;
  powerConsumption?: string;
  powerValue?: number;
  powerUnit?: "W" | "kWh/월" | "kWh/년";
  installationConditions?: string;
  badge?: "추천" | "베스트";
  image: string;
  specs: [string, string];
  description?: string;
  monthlyFee: number;
  rentalPlans: Record<string, number>;
  placementLabel?: string;
  size: string;
  visible: boolean;
  positions: CatalogPosition;
  sortOrder?: number;
};

export type AdminCatalog = {
  version: number;
  savedAt: string;
  scenes: Array<{ id: CatalogSceneId; label: string; number: string; image: string }>;
  products: CatalogProduct[];
};

const sceneSeed: AdminCatalog["scenes"] = [
  { id: "exterior", number: "01", label: "외관", image: "/manus-storage/rental-exterior_bb502fb8.jpg" },
  { id: "entry", number: "02", label: "현관", image: "/manus-storage/rental-entry_407351a2.jpg" },
  { id: "living", number: "03", label: "확장 거실", image: "/manus-storage/coway-living-expanded_24f70988.jpg" },
  { id: "bedroom", number: "04", label: "큰방", image: "/manus-storage/rental-bedroom_2f55b638.jpg" },
  { id: "bathroom", number: "05", label: "욕실", image: "/manus-storage/bathroom-water-softener-composited_ed701cbd.webp" },
  { id: "kitchen", number: "06", label: "주방", image: "/manus-storage/kitchen-water-purifier-composited_25dd5814.webp" },
];

const p = (id: string, sceneId: CatalogSceneId, name: string, category: string, model: string, image: string, specs: [string, string], monthlyFee: number, desktop: [number, number], mobile: [number, number], size: string, placementLabel?: string, tags: string[] = []): CatalogProduct => ({
  id, sceneId, name, category, tags, model, image, specs, monthlyFee, rentalPlans: { "3년": monthlyFee, "5년": monthlyFee, "7년": monthlyFee, "9년": monthlyFee }, size, placementLabel, visible: true,
  positions: { desktop: { left: desktop[0], top: desktop[1] }, tablet: { left: desktop[0], top: desktop[1] }, mobile: { left: mobile[0], top: mobile[1] } },
});

export const initialCatalog: AdminCatalog = {
  version: 1,
  savedAt: "",
  scenes: sceneSeed,
  products: [
    p("air-purifier", "living", "노블 공기청정기", "공기청정기", "Coway Air Care · 화이트", "/manus-storage/air-purifier_7015fd9d.png", ["360° 순환 관리", "거실용 케어"], 18900, [36.5, 59], [10, 63], "clamp(130px, 17vw, 260px)"),
    p("massage-chair", "living", "리클라이닝 안마의자", "안마의자", "Coway Relax · 그레이", "/manus-storage/massage-chair_f201ba04.png", ["전신 릴랙싱", "무중력 리클라이닝"], 59900, [46, 58], [46, 58], "clamp(170px, 23vw, 345px)"),
    p("dehumidifier", "living", "프리미엄 제습기", "제습기", "Coway Dry Care · 화이트", "/manus-storage/dehumidifier_a4afb4d0.png", ["사계절 습도 케어", "컴팩트 바디"], 14900, [83.5, 61.5], [88, 68], "clamp(105px, 13vw, 205px)"),
    p("water-purifier", "kitchen", "아이콘 정수기", "정수기", "Coway Icon · 화이트", "/manus-storage/water-purifier_5bcf60f9.png", ["냉·온·정수", "슬림 스탠드형"], 24900, [86, 43], [86, 43], "clamp(125px, 15vw, 235px)"),
    p("induction", "kitchen", "프라임 인덕션", "인덕션", "Coway Prime · 블랙", "/manus-storage/induction_5a4af1a7.png", ["빌트인 조리", "간결한 터치 제어"], 16900, [47, 70], [47, 70], "clamp(170px, 26vw, 385px)"),
    p("bidet", "bathroom", "스마트 비데", "비데", "Coway Care Seat · 화이트", "/manus-storage/bidet_7d051871.png", ["세정·건조 케어", "리모컨 조작"], 12900, [83.5, 72], [83.5, 72], "clamp(170px, 25vw, 360px)"),
    p("water-softener", "bathroom", "프리미엄 연수기", "연수기", "Coway Soft Care · 화이트", "/manus-storage/water-softener_07fccdf4.png", ["생활수 연수 관리", "슬림 설치"], 19900, [7.5, 77], [7.5, 77], "clamp(115px, 14vw, 215px)", "연수기 설치 제안"),
    p("mattress", "bedroom", "BEREX 매트리스", "매트리스", "Coway BEREX · 베이지", "/manus-storage/mattress_93b7e058.png", ["분리형 매트리스", "안정적인 지지감"], 39900, [35, 74], [35, 74], "clamp(205px, 31vw, 480px)"),
    p("style-care", "bedroom", "의류관리기", "의류관리기", "Coway Style Care · 실버", "/manus-storage/style-care_d58792b6.png", ["의류 컨디션 케어", "슬림 수납형"], 29900, [82, 61], [82, 61], "clamp(110px, 13vw, 205px)"),
  ],
};

const STORAGE_KEY = "rental-home-admin-catalog";

function normalizePowerSpecification(product: CatalogProduct): CatalogProduct {
  if (product.powerValue !== undefined && product.powerUnit) return product;
  const legacy = product.powerConsumption?.match(/[\d.]+/)?.[0];
  const parsed = legacy ? Number(legacy) : undefined;
  const unit = product.powerConsumption?.includes("kWh/년") ? "kWh/년" : product.powerConsumption?.includes("kWh") ? "kWh/월" : "W";
  return { ...product, powerValue: Number.isFinite(parsed) ? parsed : undefined, powerUnit: Number.isFinite(parsed) ? unit : undefined };
}

export function formatPowerSpecification(product: Pick<CatalogProduct, "powerConsumption" | "powerValue" | "powerUnit">): string | undefined {
  if (product.powerValue !== undefined && product.powerUnit) return `${product.powerValue.toLocaleString("ko-KR")}${product.powerUnit}`;
  return product.powerConsumption;
}

export function getStoredCatalog(): AdminCatalog | null {
  if (typeof window === "undefined") return null;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null") as AdminCatalog | null;
    if (!parsed?.products || !parsed?.scenes) return null;
    return { ...parsed, products: parsed.products.map((product) => normalizePowerSpecification({ ...product, rentalPlans: product.rentalPlans ?? { "3년": product.monthlyFee, "5년": product.monthlyFee, "7년": product.monthlyFee, "9년": product.monthlyFee } })) };

  } catch {
    return null;
  }
}

export function saveStoredCatalog(catalog: AdminCatalog) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...catalog, savedAt: new Date().toISOString() }));
}

export function clearStoredCatalog() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
}

export function createCatalogProduct(sceneId: CatalogSceneId, index: number): CatalogProduct {
  return p(`custom-${Date.now()}`, sceneId, `새 제품 ${index}`, "신규 카테고리", "모델명 입력", "/manus-storage/air-purifier_7015fd9d.png", ["핵심 사양 입력", "설치 안내 입력"], 19900, [50, 50], [50, 50], "clamp(110px, 15vw, 220px)");
}

export type BulkEditOptions = { priceMode: "set" | "add"; priceValue: number; visibility: "unchanged" | "visible" | "hidden" };

export function reorderCatalogProducts(catalog: AdminCatalog, draggedId: string, targetId: string): AdminCatalog {
  if (draggedId === targetId) return catalog;
  const products = [...catalog.products];
  const from = products.findIndex((product) => product.id === draggedId);
  const to = products.findIndex((product) => product.id === targetId);
  if (from < 0 || to < 0) return catalog;
  const [moved] = products.splice(from, 1);
  products.splice(to, 0, moved);
  return { ...catalog, version: catalog.version + 1, products };
}

export function applyCatalogBulkEdit(catalog: AdminCatalog, productIds: string[], options: BulkEditOptions): AdminCatalog {
  const selected = new Set(productIds);
  return {
    ...catalog,
    version: catalog.version + 1,
    products: catalog.products.map((product) => {
      if (!selected.has(product.id)) return product;
      const monthlyFee = options.priceMode === "set" ? (options.priceValue > 0 ? options.priceValue : product.monthlyFee) : Math.max(0, product.monthlyFee + options.priceValue);
      return { ...product, monthlyFee, ...(options.visibility === "visible" ? { visible: true } : options.visibility === "hidden" ? { visible: false } : {}) };
    }),
  };
}
