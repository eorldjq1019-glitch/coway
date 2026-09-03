import type { Variant, HousingId } from "../../../shared/pricing";

export interface SceneImageMatchResult {
  variantId: string;
  housing: HousingId;
}

export function matchSceneImageFile(
  fileName: string,
  variants: Variant[]
): SceneImageMatchResult | null {
  if (!fileName) return null;

  const normalized = fileName.toLowerCase().replace(/[\-_.]/g, " ");

  // 1. Identify housing token
  let detectedHousing: HousingId | null = null;
  if (/studio|원룸/.test(normalized)) {
    detectedHousing = "studio";
  } else if (/tworoom|투룸/.test(normalized)) {
    detectedHousing = "tworoom";
  } else if (/apt84|84평|다가구|\b84\b/.test(normalized)) {
    detectedHousing = "apt84";
  }

  if (!detectedHousing) return null;

  // 2. Identify variant / color token
  let matchedVariantId: string | null = null;

  for (const v of variants) {
    const tokens = [
      v.id.toLowerCase(),
      v.colorName.toLowerCase(),
      ...(v.aliases || []).map((a) => a.toLowerCase()),
    ];

    // Check english standard colors like black/white if in tokens or id
    for (const token of tokens) {
      if (!token) continue;
      // Handle word boundary or substring match
      const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(`(^|\\s|[^a-zA-Z0-9가-힣])${escaped}($|\\s|[^a-zA-Z0-9가-힣])`, "i");
      if (regex.test(normalized) || normalized.includes(token)) {
        matchedVariantId = v.id;
        break;
      }
    }
    if (matchedVariantId) break;
  }

  if (!matchedVariantId) return null;

  return {
    variantId: matchedVariantId,
    housing: detectedHousing,
  };
}
