import type { Variant, SceneImages, PriceTable, Promotion } from "../../../../shared/pricing";

export const SCENE_OPTIONS = [
  { id: "living", label: "거실 (living)" },
  { id: "kitchen", label: "주방 (kitchen)" },
  { id: "bedroom", label: "큰방 (bedroom)" },
  { id: "bathroom", label: "욕실 (bathroom)" },
  { id: "entry", label: "현관 (entry)" },
  { id: "exterior", label: "외관 (exterior)" },
] as const;

export const CATEGORY_OPTIONS = [
  "정수기",
  "공기청정기",
  "비데",
  "연수기",
  "매트리스",
  "안마의자",
  "의류청정기",
  "전기레인지",
  "기타",
];

export type ProductI18nData = Partial<
  Record<
    "en" | "ms" | "th" | "id" | "vi" | "zh" | "ja",
    {
      name?: string;
      spec1?: string;
      spec2?: string;
    }
  >
>;

export interface ProductFormData {
  id: string;
  sceneId: string;
  name: string;
  category: string;
  model: string;
  manufacturerModelNumber: string;
  powerConsumption: string;
  powerValue: number | "";
  powerUnit: "W" | "kWh/월" | "kWh/년" | "";
  installationConditions: string;
  badge: "추천" | "베스트" | "";
  image: string;
  spec1: string;
  spec2: string;
  description: string;
  monthlyFee: number | "";
  plan3: number | "";
  plan5: number | "";
  plan6: number | "";
  plan7: number | "";
  plan9: number | "";
  placementLabel: string;
  size: string;
  sizeScale: number;
  tags: string;
  visible: boolean;
  sortOrder: number;
  desktopLeft: number;
  desktopTop: number;
  tabletLeft: number;
  tabletTop: number;
  mobileLeft: number;
  mobileTop: number;
  i18n?: ProductI18nData;
  status?: "active" | "soldout" | "discontinued";
  variants?: Variant[];
  sceneImages?: SceneImages;
  priceTable?: PriceTable;
  promotions?: Promotion[];
  detailImages?: string[];
  specsTable?: { label: string; value: string }[];
}

export const DEFAULT_FORM: ProductFormData = {
  id: "",
  sceneId: "living",
  name: "",
  category: "정수기",
  model: "",
  manufacturerModelNumber: "",
  powerConsumption: "",
  powerValue: "",
  powerUnit: "",
  installationConditions: "",
  badge: "",
  image: "",
  spec1: "",
  spec2: "",
  description: "",
  monthlyFee: 0,
  plan3: "",
  plan5: "",
  plan6: "",
  plan7: "",
  plan9: "",
  placementLabel: "",
  size: "clamp(130px, 17vw, 260px)",
  sizeScale: 1,
  tags: "",
  visible: false,
  sortOrder: 0,
  desktopLeft: 50,
  desktopTop: 50,
  tabletLeft: 50,
  tabletTop: 50,
  mobileLeft: 50,
  mobileTop: 50,
  i18n: {},
  status: "active",
  variants: [],
  sceneImages: {},
  priceTable: undefined,
  promotions: [],
  detailImages: [],
  specsTable: [],
};
