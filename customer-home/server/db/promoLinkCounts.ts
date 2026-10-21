import { firestore } from "../_core/firestore.js";
import { captureServerError } from "../_core/monitoring.js";
import { cachedRead, invalidateRead } from "./readCache.js";

// ponytail: 활동 기록 쓰기가 실패한 신청(consultations.ts:122 catch)은 빠진다 — 그 경우 captureServerError 로 남음
export async function countConsultationsForSlug(slug: string): Promise<number | null> {
  const cacheKey = `promoCount:${slug}`;
  try {
    return await cachedRead(cacheKey, 60_000, async () => {
      const snap = await firestore
        .collection("consultationActivities")
        .where("metadataJson.source.landingSlug", "==", slug)
        .count()
        .get();
      return snap.data().count ?? 0;
    });
  } catch (err) {
    await captureServerError(err, { stage: "promoLinkCounts", slug });
    return null;
  }
}

export async function getPromoLinkCounts(slugs: string[]): Promise<Record<string, number | null>> {
  const targetSlugs = Array.from(new Set(slugs.filter(Boolean))).slice(0, 20);
  const results = await Promise.all(
    targetSlugs.map(async (slug) => {
      const total = await countConsultationsForSlug(slug);
      return [slug, total] as const;
    })
  );
  return Object.fromEntries(results);
}

export function clearPromoLinkCountsCache(slug?: string): void {
  if (slug) {
    invalidateRead(`promoCount:${slug}`);
  } else {
    invalidateRead("promoCount");
  }
}
