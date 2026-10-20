import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { isPartnerApplication } from "../leadSourceMatch.js";
import { isWon, WON_STAGES } from "../../shared/leadOutcome.js";
import { ENV } from "../_core/env.js";

export async function createMarkerClick(input: {
  productId: string;
  sceneId: string;
  sessionId: string;
}): Promise<void> {
  await firestore.collection("markerClickEvents").add({
    ...input,
    createdAt: FieldValue.serverTimestamp(),
  });
}

export async function getMarkerClickStats(
  period: "day" | "week" | "month" = "week"
): Promise<{ productId: string; sceneId: string; clicks: number }[]> {
  const start = new Date();
  if (period === "day") start.setDate(start.getDate() - 1);
  if (period === "week") start.setDate(start.getDate() - 7);
  if (period === "month") start.setDate(start.getDate() - 30);

  const snap = await firestore
    .collection("markerClickEvents")
    .where("createdAt", ">=", Timestamp.fromDate(start))
    .get();

  const counts = new Map<string, { productId: string; sceneId: string; clicks: number }>();
  snap.docs.forEach((doc) => {
    const data = doc.data();
    const productId = data.productId as string | undefined;
    const sceneId = data.sceneId as string | undefined;
    if (!productId || !sceneId) return;
    const key = `${productId}__${sceneId}`;
    const entry = counts.get(key) ?? { productId, sceneId, clicks: 0 };
    entry.clicks += 1;
    counts.set(key, entry);
  });
  return Array.from(counts.values()).sort((a, b) => b.clicks - a.clicks);
}

const FUNNEL_CACHE_TTL_MS = 5 * 60 * 1000;

interface FunnelCacheEntry {
  data: { markerClicks: number; savedPlans: number; consultations: number; won: number };
  expiresAt: number;
}

const funnelCache = new Map<string, FunnelCacheEntry>();

export function _resetConversionFunnelCacheForTests(): void {
  funnelCache.clear();
}

async function loadAnalyticsEventCounts(fromTs: number): Promise<{ productSheetCount: number; markerClickCount: number }> {
  // 1. Supabase 우선 시도 (설정되어 있는 경우)
  if (ENV?.supabaseUrl && ENV?.supabaseServiceRoleKey) {
    try {
      const url = `${ENV.supabaseUrl}/rest/v1/analytics_events?ts=gte.${fromTs}&select=name,type&limit=5000`;
      const resp = await fetch(url, {
        headers: {
          apikey: ENV.supabaseServiceRoleKey,
          Authorization: `Bearer ${ENV.supabaseServiceRoleKey}`,
        },
      });
      if (resp.ok) {
        const events = (await resp.json()) as Array<{ name?: string; type?: string }>;
        const productSheetCount = events.filter((e) => e.name === "product_sheet" || e.type === "product_sheet").length;
        const markerClickCount = events.filter((e) => e.name === "marker_click").length;
        return { productSheetCount, markerClickCount };
      }
    } catch {
      // Supabase 실패 시 Firestore 폴백
    }
  }

  // 2. Firestore 폴백: 20,000건 제한에서 2,000건 제한으로 축소
  const eventSnap = await firestore
    .collection("analytics_events")
    .where("ts", ">=", fromTs)
    .limit(2000)
    .get();

  const productSheetCount = eventSnap.docs.filter((d: any) => {
    const data = d.data();
    return data.name === "product_sheet" || data.type === "product_sheet";
  }).length;
  const markerClickCount = eventSnap.docs.filter((d: any) => d.data().name === "marker_click").length;

  return { productSheetCount, markerClickCount };
}

export async function getConversionFunnelStats(
  period: "week" | "month" = "week"
): Promise<{ markerClicks: number; savedPlans: number; consultations: number; won: number }> {
  const cached = funnelCache.get(period);
  const now = Date.now();
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  const from = new Date();
  from.setDate(from.getDate() - (period === "week" ? 7 : 30));
  const fromTs = Timestamp.fromDate(from);

  const consultQuery = firestore.collection("consultationRequests").where("createdAt", ">=", fromTs);
  const [markerSnap, plansSnap, wonSnap, consultSnap, eventCounts] = await Promise.all([
    firestore.collection("markerClickEvents").where("createdAt", ">=", fromTs).count().get(),
    firestore.collection("sharedRentalPlans").where("createdAt", ">=", fromTs).count().get(),
    firestore
      .collection("consultationRequests")
      .where("leadStage", "in", [...WON_STAGES])
      .where("createdAt", ">=", fromTs)
      .count()
      .get(),
    typeof (consultQuery as any).get === "function" ? (consultQuery as any).get() : null,
    loadAnalyticsEventCounts(from.getTime()),
  ]);

  let consultationsCount = 0;
  let wonCount = 0;
  if (consultSnap && Array.isArray(consultSnap.docs)) {
    const valid = consultSnap.docs.filter((d: any) => !isPartnerApplication(d));
    consultationsCount = valid.length;
    wonCount = valid.filter((d: any) => isWon(d.data?.())).length;
  } else if (typeof (consultQuery as any).count === "function") {
    const cSnap = await (consultQuery as any).count().get();
    consultationsCount = cSnap?.data ? cSnap.data().count : 0;
    wonCount = wonSnap?.data ? wonSnap.data().count : 0;
  }

  const legacyMarkerCount =
    (markerSnap?.data ? markerSnap.data().count : 0) + eventCounts.markerClickCount;

  const result = {
    markerClicks: eventCounts.productSheetCount > 0 ? eventCounts.productSheetCount : legacyMarkerCount,
    savedPlans: plansSnap.data().count,
    consultations: consultationsCount,
    won: wonCount,
  };

  funnelCache.set(period, {
    data: result,
    expiresAt: now + FUNNEL_CACHE_TTL_MS,
  });

  return result;
}
