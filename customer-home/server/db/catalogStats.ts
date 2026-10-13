import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";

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

export async function getConversionFunnelStats(
  period: "week" | "month" = "week"
): Promise<{ markerClicks: number; savedPlans: number; consultations: number; won: number }> {
  const from = new Date();
  from.setDate(from.getDate() - (period === "week" ? 7 : 30));
  const fromTs = Timestamp.fromDate(from);

  const [markerSnap, eventSnap, plansSnap, consultationsSnap, wonSnap] = await Promise.all([
    firestore.collection("markerClickEvents").where("createdAt", ">=", fromTs).count().get(),
    firestore.collection("analytics_events").where("ts", ">=", from.getTime()).limit(20000).get(),
    firestore.collection("sharedRentalPlans").where("createdAt", ">=", fromTs).count().get(),
    firestore.collection("consultationRequests").where("createdAt", ">=", fromTs).count().get(),
    firestore
      .collection("consultationRequests")
      .where("createdAt", ">=", fromTs)
      .where("leadStage", "==", "won")
      .count()
      .get(),
  ]);

  return {
    markerClicks:
      markerSnap.data().count + eventSnap.docs.filter((d) => d.data().name === "marker_click").length,
    savedPlans: plansSnap.data().count,
    consultations: consultationsSnap.data().count,
    won: wonSnap.data().count,
  };
}
