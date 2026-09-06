import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { CONSULTATIONS, TRACKING_EVENTS } from "../../shared/collections.js";

export async function getAnalytics(since: Date) {
  const sinceTs = Timestamp.fromDate(since);
  const [eventsSnap, consultationsSnap] = await Promise.all([
    firestore.collection(TRACKING_EVENTS).where("createdAt", ">=", sinceTs).get(),
    firestore.collection(CONSULTATIONS).where("createdAt", ">=", sinceTs).get(),
  ]);
  const events = new Map<string, number>();
  for (const doc of eventsSnap.docs) {
    const type = doc.data()?.eventType as string | undefined;
    if (type) events.set(type, (events.get(type) ?? 0) + 1);
  }
  const referralCounts = new Map<string | null, number>();
  for (const doc of consultationsSnap.docs) {
    const code = (doc.data()?.referralCode as string | undefined) ?? null;
    referralCounts.set(code, (referralCounts.get(code) ?? 0) + 1);
  }
  const referralLeads = Array.from(referralCounts.entries())
    .map(([code, count]) => ({ code, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  return {
    visits: events.get("page_view") ?? 0,
    ctaClicks: events.get("cta_click") ?? 0,
    formStarts: events.get("form_started") ?? 0,
    submitted: events.get("form_submitted") ?? 0,
    kakaoClicks: events.get("kakao_click") ?? 0,
    consultations: consultationsSnap.size,
    referralLeads,
  };
}
