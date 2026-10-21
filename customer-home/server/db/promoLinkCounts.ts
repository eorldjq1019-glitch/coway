import { firestore } from "../_core/firestore.js";
import { cachedRead, invalidateRead } from "./readCache.js";

export async function countConsultationsForSlug(slug: string): Promise<number> {
  const cacheKey = `promoCount:${slug}`;
  return cachedRead(cacheKey, 60_000, async () => {
    let newCount = 0;
    let reappliedCount = 0;

    try {
      const snap = await firestore
        .collection("consultationRequests")
        .where("source.landingSlug", "==", slug)
        .count()
        .get();
      newCount = (typeof snap.data === "function" ? snap.data()?.count : (snap as any)?.data?.count) ?? 0;
    } catch {
      newCount = 0;
    }

    try {
      const snap = await firestore
        .collection("consultationActivities")
        .where("metadataJson.source.landingSlug", "==", slug)
        .limit(500)
        .get();
      const docs = snap?.docs ?? [];
      reappliedCount = docs.filter((d: any) => {
        const data = typeof d.data === "function" ? d.data() : d;
        return data?.type === "reapplied";
      }).length;
    } catch {
      reappliedCount = 0;
    }

    return newCount + reappliedCount;
  });
}

export async function getPromoLinkCounts(slugs: string[]): Promise<Record<string, number>> {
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
