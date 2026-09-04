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

export function resolveProductSceneImage(
  product?: any,
  variantId?: string | null,
  housing: string = "apt84",
): string {
  const targetHousing = (housing === "studio" || housing === "tworoom" || housing === "apt84") ? housing : "apt84";
  const sceneImages = product?.sceneImages;
  const variants = product?.variants ?? [];
  const defaultVariant = variants.find((v: any) => v.isDefault) ?? variants[0];
  const selectedVariant = variants.find((v: any) => v.id === variantId) ?? defaultVariant;

  // 1단계: 선택 색상의 현재 주거 씬 이미지
  if (selectedVariant && sceneImages?.[selectedVariant.id]?.[targetHousing]) {
    return sceneImages[selectedVariant.id][targetHousing];
  }
  // 2단계: 선택 색상의 apt84 이미지
  if (selectedVariant && sceneImages?.[selectedVariant.id]?.apt84) {
    return sceneImages[selectedVariant.id].apt84;
  }
  // 3단계: 기본 색상의 현재 주거 씬 이미지
  if (defaultVariant && sceneImages?.[defaultVariant.id]?.[targetHousing]) {
    return sceneImages[defaultVariant.id][targetHousing];
  }
  // 4단계: 기본 색상의 apt84 이미지
  if (defaultVariant && sceneImages?.[defaultVariant.id]?.apt84) {
    return sceneImages[defaultVariant.id].apt84;
  }

  // 5단계: 모델별 전용 하드코딩 씬
  if (product?.id && (MODEL_SPECIFIC_SCENES[product.id] || HOUSING_MODEL_SPECIFIC_SCENES[targetHousing]?.[product.id])) {
    return resolveSceneImage(targetHousing, product?.category ?? "purifier", product?.id);
  }

  // 6단계: R2 매니페스트 매칭 (모델코드 매칭 우선, 없으면 카테고리 랜덤 full)
  const candidate = pickProductImage(product?.category ?? "purifier", {
    modelCode: selectedVariant?.modelCode || product?.modelCode,
    preferColor: selectedVariant?.colorName,
    size: "full",
  });
  if (candidate) {
    return imageUrl(candidate.full);
  }

  // 7단계: 카테고리 기본 하드코딩 fallback
  return resolveSceneImage(targetHousing, product?.category ?? "purifier", product?.id);
}
