import { pickProductImage } from "@/lib/randomProductImage";
import { imageUrl } from "@/lib/productImageUrl";

export const ROOM_REAL_SCENES: Record<string, Record<string, { image: string }>> = {
  apt84: {
    purifier: { image: "/assets/scene_center_purifier.jpg" },
    air: { image: "/assets/scene_center_air.jpg" },
    bidet: { image: "/assets/scene_center_bidet.jpg" },
    softener: { image: "/assets/scene_center_softener.jpg" },
    mattress: { image: "/assets/scene_center_mattress.jpg" },
    style: { image: "/assets/scene_center_style.jpg" },
    induction: { image: "/assets/scene_center_induction.jpg" },
    massage: { image: "/assets/scene_center_massage.jpg" },
  },
  studio: {
    purifier: { image: "/assets/scene_studio_purifier.jpg" },
    air: { image: "/assets/scene_studio_air.jpg" },
    bidet: { image: "/assets/scene_studio_bidet.jpg" },
    softener: { image: "/assets/scene_studio_softener.jpg" },
    mattress: { image: "/assets/scene_studio_mattress.jpg" },
    style: { image: "/assets/scene_studio_style.jpg" },
    induction: { image: "/assets/scene_studio_induction.jpg" },
    massage: { image: "/assets/scene_studio_massage.jpg" },
  },
  tworoom: {
    purifier: { image: "/assets/scene_tworoom_purifier.jpg" },
    air: { image: "/assets/scene_tworoom_air.jpg" },
    bidet: { image: "/assets/scene_tworoom_bidet.jpg" },
    softener: { image: "/assets/scene_tworoom_softener.jpg" },
    mattress: { image: "/assets/scene_tworoom_mattress.jpg" },
    style: { image: "/assets/scene_tworoom_style.jpg" },
    induction: { image: "/assets/scene_tworoom_induction.jpg" },
    massage: { image: "/assets/scene_tworoom_massage.jpg" },
  },
};

export function getRealScene(housingTypeId?: string, applianceId?: string): { image: string } {
  const housing = housingTypeId && ROOM_REAL_SCENES[housingTypeId] ? housingTypeId : "apt84";
  const appliance = applianceId ?? "purifier";
  const scene =
    ROOM_REAL_SCENES[housing]?.[appliance] ??
    ROOM_REAL_SCENES.apt84[appliance] ??
    ROOM_REAL_SCENES.apt84.purifier;
  return scene && scene.image ? scene : { image: "/assets/scene_center_purifier.jpg" };
}

export function getFallbackScene(applianceId?: string): string {
  const appliance = applianceId ?? "purifier";
  return ROOM_REAL_SCENES.apt84[appliance]?.image ?? ROOM_REAL_SCENES.apt84.purifier.image;
}

export const MODEL_SPECIFIC_SCENES: Record<string, string> = {
  p1: "/assets/scene_center_purifier.jpg", p2: "/assets/scene_center_purifier.jpg", p3: "/assets/scene_center_purifier_stand.jpg",
  a1: "/assets/scene_center_air.jpg", a2: "/assets/scene_center_air.jpg", a3: "/assets/scene_center_dehumidifier.jpg",
  b1: "/assets/scene_center_bidet.jpg", b2: "/assets/scene_center_bidet.jpg",
  wf1: "/assets/scene_center_softener.jpg", wf2: "/assets/scene_center_softener.jpg",
  m1: "/assets/scene_center_mattress.jpg", m2: "/assets/scene_center_mattress.jpg",
  s1: "/assets/scene_center_style.jpg", s2: "/assets/scene_center_style.jpg",
  i1: "/assets/scene_center_induction.jpg", i2: "/assets/scene_center_induction.jpg",
  mc1: "/assets/scene_center_massage.jpg", mc2: "/assets/scene_center_massage.jpg", mc3: "/assets/scene_center_massage.jpg",
};

export const HOUSING_MODEL_SPECIFIC_SCENES: Record<string, Record<string, string>> = {
  apt84: MODEL_SPECIFIC_SCENES,
  studio: { a3: "/assets/scene_studio_dehumidifier.jpg" },
  tworoom: { p3: "/assets/scene_tworoom_purifier_stand.jpg", a3: "/assets/scene_tworoom_dehumidifier.jpg" },
};

export function resolveSceneImage(housingTypeId?: string, applianceId?: string, modelId?: string): string {
  const housing = housingTypeId && ROOM_REAL_SCENES[housingTypeId] ? housingTypeId : "apt84";
  const appliance = applianceId ?? "purifier";

  if (modelId && HOUSING_MODEL_SPECIFIC_SCENES[housing]?.[modelId]) {
    return HOUSING_MODEL_SPECIFIC_SCENES[housing][modelId];
  }
  if (ROOM_REAL_SCENES[housing]?.[appliance]?.image) {
    return ROOM_REAL_SCENES[housing][appliance].image;
  }
  if (modelId && MODEL_SPECIFIC_SCENES[modelId]) {
    return MODEL_SPECIFIC_SCENES[modelId];
  }
  return getFallbackScene(appliance);
}

export const CATEGORY_TO_ROOM_SLUG: Record<string, string> = {
  purifier: "purifier", "정수기": "purifier",
  air: "air", "공기청정기": "air",
  bidet: "bidet", "비데": "bidet",
  softener: "softener", "연수기": "softener",
  mattress: "mattress", "매트리스": "mattress",
  style: "style", "의류청정기": "style", "의류관리기": "style",
  induction: "induction", "인덕션": "induction", "전기레인지": "induction",
  massage: "massage", "안마의자": "massage",
  dehumidifier: "dehumidifier", "제습기": "dehumidifier",
  aircon: "aircon", "에어컨": "aircon",
  "food-waste": "food-waste", "음식물처리기": "food-waste",
  humidifier: "humidifier", "가습기": "humidifier",
  "bed-frame": "bed-frame", "침대프레임": "bed-frame", "프레임": "bed-frame",
  "massage-bed": "massage-bed", "안마베드": "massage-bed",
  onebody: "onebody", "원바디": "onebody", "원바디 매트리스": "onebody",
};

export const VALID_ROOM_KEYS = new Set([
  // 스탠드 정수기 전용 배경(바닥이 보이는 구도) — 2026-09-08 사장님 제공분 추가
  "studio-purifier-stand", "apt84-purifier-stand",
  "studio-purifier", "studio-air", "studio-bidet", "studio-softener", "studio-mattress",
  "studio-style", "studio-induction", "studio-massage", "studio-dehumidifier", "studio-aircon",
  "studio-food-waste", "studio-humidifier", "studio-bed-frame", "studio-massage-bed", "studio-onebody",
  "tworoom-purifier", "tworoom-purifier-stand", "tworoom-air", "tworoom-bidet", "tworoom-softener",
  "tworoom-mattress", "tworoom-style", "tworoom-induction", "tworoom-massage", "tworoom-dehumidifier",
  "tworoom-aircon", "tworoom-food-waste", "tworoom-humidifier", "tworoom-bed-frame", "tworoom-massage-bed",
  "tworoom-onebody",
  "apt84-purifier", "apt84-air", "apt84-bidet", "apt84-softener", "apt84-mattress",
  "apt84-style", "apt84-induction", "apt84-massage", "apt84-dehumidifier", "apt84-aircon",
  "apt84-food-waste", "apt84-humidifier", "apt84-bed-frame", "apt84-massage-bed", "apt84-onebody",
]);

export interface RoomBackground {
  key: string;
  src: string;
  srcSet: string;
}

export function resolveRoomBackground(
  housingTypeId?: string,
  applianceId?: string,
  modelId?: string,
): RoomBackground {
  const housing = housingTypeId === "studio" ? "studio" : housingTypeId === "tworoom" ? "tworoom" : "apt84";
  let slug = CATEGORY_TO_ROOM_SLUG[applianceId ?? ""] || applianceId || "purifier";

  // 스탠드형 정수기는 바닥에 서는 제품이라 싱크대 상판 배경을 쓰면 떠 보인다.
  // 주거형 3종 모두 전용 배경(바닥이 보이는 구도)이 있으므로 전부 여기로 보낸다.
  if (slug === "purifier" || slug === "purifier-stand") {
    if (slug === "purifier-stand" || modelId === "p3" || (modelId && /stand|스탠드/i.test(modelId))) {
      slug = "purifier-stand";
    }
  }

  let key = `${housing}-${slug}`;
  if (!VALID_ROOM_KEYS.has(key)) {
    key = `apt84-${slug}`;
    if (!VALID_ROOM_KEYS.has(key)) {
      key = "apt84-purifier";
    }
  }

  return {
    key,
    src: `/assets/rooms/${key}.webp`,
    srcSet: `/assets/rooms/${key}-1x.webp 1x, /assets/rooms/${key}.webp 2x`,
  };
}

export const FLOOR_LINES: Record<string, number> = {
  induction: 0.66,
  bidet: 0.72,
  softener: 0.66,
  humidifier: 0.60,
  "food-waste": 0.62,
  aircon: 0.35,
};

export function getFloorLine(applianceId?: string): number {
  if (!applianceId) return 0.78;
  const slug = CATEGORY_TO_ROOM_SLUG[applianceId] || applianceId;
  return FLOOR_LINES[slug] ?? 0.78;
}

export function resolveProductSceneImage(
  product?: any,
  variantId?: string | null,
  housing: string = "apt84",
): string | null {
  const targetHousing = (housing === "studio" || housing === "tworoom" || housing === "apt84") ? housing : "apt84";
  const sceneImages = product?.sceneImages;
  if (!sceneImages || typeof sceneImages !== "object") return null;

  const variants = product?.variants ?? [];
  const defaultVariant = variants.find((v: any) => v.isDefault) ?? variants[0];
  const selectedVariant = variants.find((v: any) => v.id === variantId) ?? defaultVariant;

  if (selectedVariant && sceneImages[selectedVariant.id]?.[targetHousing]) {
    return sceneImages[selectedVariant.id][targetHousing];
  }
  if (selectedVariant && sceneImages[selectedVariant.id]?.apt84) {
    return sceneImages[selectedVariant.id].apt84;
  }
  if (defaultVariant && sceneImages[defaultVariant.id]?.[targetHousing]) {
    return sceneImages[defaultVariant.id][targetHousing];
  }
  if (defaultVariant && sceneImages[defaultVariant.id]?.apt84) {
    return sceneImages[defaultVariant.id].apt84;
  }
  return null;
}
