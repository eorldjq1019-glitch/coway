import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { CONSULTATIONS } from "./collections.js";

export type TrackingEventType = "page_view" | "cta_click" | "form_started" | "form_submitted" | "kakao_click" | "referral_visit";

export type AppNotification = {
  id: string;
  targetRole: "agent" | "manager" | "admin";
  type: string;
  title: string;
  body?: string | null;
  actionUrl?: string | null;
  isRead: boolean;
  createdAt: Date;
};

function toFirestoreDoc<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val === undefined) continue;
    if (val instanceof Date) result[key] = Timestamp.fromDate(val);
    else if (val !== null && typeof val === "object" && !Array.isArray(val) && !(val instanceof Timestamp)) {
      result[key] = toFirestoreDoc(val as Record<string, unknown>);
    } else result[key] = val;
  }
  return result;
}

function fromFirestoreDoc<T>(doc: FirebaseFirestore.DocumentSnapshot): T {
  const data = doc.data() ?? {};
  const convert = (val: unknown): unknown => {
    if (!val) return val;
    if (val instanceof Timestamp || typeof (val as { toDate?: unknown }).toDate === "function") return (val as Timestamp).toDate();
    if (Array.isArray(val)) return val.map(convert);
    if (typeof val === "object") {
      const res: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) res[k] = convert(v);
      return res;
    }
    return val;
  };
  return { id: doc.id, ...(convert(data) as Record<string, unknown>) } as T;
}

export async function getPartnerAnalytics(since: Date) {
  const sinceTs = Timestamp.fromDate(since);
  const [eventsSnap, consultationsSnap, usagesSnap] = await Promise.all([
    firestore.collection("trackingEvents").where("createdAt", ">=", sinceTs).get(),
    firestore.collection(CONSULTATIONS).where("createdAt", ">=", sinceTs).get(),
    firestore.collection("referralUsages").where("createdAt", ">=", sinceTs).get().catch(() => ({ docs: [] } as any)),
  ]);

  const events = new Map<string, number>();
  for (const doc of eventsSnap.docs) {
    const type = doc.data()?.eventType as string | undefined;
    if (type) events.set(type, (events.get(type) ?? 0) + 1);
  }

  let applied = 0;
  let approved = 0;
  const referralCounts = new Map<string | null, number>();
  for (const doc of consultationsSnap.docs) {
    const d = doc.data();
    if (d.inboundChannel === "partner_recruiting" || !!d.partnerApprovalStatus) {
      applied += 1;
      if (d.partnerApprovalStatus === "approved") approved += 1;
    }
    const code = (d.referralCode as string | undefined) ?? null;
    referralCounts.set(code, (referralCounts.get(code) ?? 0) + 1);
  }

  const activeCodes = new Set<string>();
  usagesSnap.docs.forEach((u: any) => {
    const c = u.data()?.referralCode;
    if (c) activeCodes.add(c);
  });

  const referralLeads = Array.from(referralCounts.entries())
    .map(([code, count]) => ({ code, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const visitors = events.get("page_view") ?? 0;
  const active = activeCodes.size;

  return {
    visits: visitors,
    ctaClicks: events.get("cta_click") ?? 0,
    formStarts: events.get("form_started") ?? 0,
    submitted: events.get("form_submitted") ?? 0,
    kakaoClicks: events.get("kakao_click") ?? 0,
    consultations: consultationsSnap.size,
    referralLeads,
    funnelStats: {
      visitors, applied, approved, active,
      conversionRates: {
        appliedFromVisitors: visitors > 0 ? Math.round((applied / visitors) * 1000) / 10 : 0,
        approvedFromApplied: applied > 0 ? Math.round((approved / applied) * 1000) / 10 : 0,
        activeFromApproved: approved > 0 ? Math.round((active / approved) * 1000) / 10 : 0,
      },
    },
  };
}

export async function getPartnerAdvancedAnalytics() {
  const [consultationsSnap, campaignsSnap, trackingSnap] = await Promise.all([
    firestore.collection(CONSULTATIONS).get(),
    firestore.collection("campaigns").get(),
    firestore.collection("trackingEvents").get(),
  ]);
  const statusMap = new Map<string, number>();
  const channelMap = new Map<string, number>();
  const consultationList: { status?: string; utmCampaign?: string; referralCode?: string }[] = [];

  consultationsSnap.docs.forEach((doc) => {
    const data = doc.data();
    const status = (data.status as string | undefined) ?? "new";
    const channel = (data.preferredContactMethod as string | undefined) ?? "전화";
    statusMap.set(status, (statusMap.get(status) ?? 0) + 1);
    channelMap.set(channel, (channelMap.get(channel) ?? 0) + 1);
    consultationList.push({ status, utmCampaign: data.utmCampaign, referralCode: data.referralCode });
  });

  const campaignStats = campaignsSnap.docs.map((doc) => {
    const cData = doc.data();
    const id = doc.id;
    const utmCampaign = cData.utmCampaign ?? null;
    const referralCode = cData.referralCode ?? null;
    let leads = 0;
    let completed = 0;
    if (utmCampaign || referralCode) {
      for (const lead of consultationList) {
        if ((utmCampaign && lead.utmCampaign === utmCampaign) || (referralCode && lead.referralCode === referralCode)) {
          leads += 1;
          if (lead.status === "closed") completed += 1;
        }
      }
    }
    return { id, name: cData.name ?? "", slug: cData.slug ?? "", spendKrw: cData.spendKrw ?? 0, utmCampaign, referralCode, leads, completed };
  });

  const funnelMap = new Map<string, { key: string; visits: number; ctaClicks: number; formStarts: number; submitted: number }>();
  const sourceMap = new Map<string, { key: string; visits: number; ctaClicks: number; formStarts: number; submitted: number }>();

  trackingSnap.docs.forEach((doc) => {
    const row = doc.data();
    const key = row.referralCode || "직접 유입";
    const source = row.utmSource || "직접 유입";
    const target = funnelMap.get(key) ?? { key, visits: 0, ctaClicks: 0, formStarts: 0, submitted: 0 };
    const sourceTarget = sourceMap.get(source) ?? { key: source, visits: 0, ctaClicks: 0, formStarts: 0, submitted: 0 };
    const eventType = row.eventType as string | undefined;

    if (eventType === "page_view" || eventType === "referral_visit") { target.visits += 1; sourceTarget.visits += 1; }
    else if (eventType === "cta_click") { target.ctaClicks += 1; sourceTarget.ctaClicks += 1; }
    else if (eventType === "form_started") { target.formStarts += 1; sourceTarget.formStarts += 1; }
    else if (eventType === "form_submitted") { target.submitted += 1; sourceTarget.submitted += 1; }
    funnelMap.set(key, target);
    sourceMap.set(source, sourceTarget);
  });

  return {
    statuses: Array.from(statusMap.entries()).map(([key, total]) => ({ key, total })),
    channels: Array.from(channelMap.entries()).map(([key, total]) => ({ key, total })),
    campaigns: campaignStats,
    funnels: Array.from(funnelMap.values()),
    channelsBySource: Array.from(sourceMap.values()),
  };
}

export async function listPartnerAppNotifications(role: "agent" | "manager" | "admin" = "agent"): Promise<AppNotification[]> {
  const snap = await firestore.collection("appNotifications").where("targetRole", "==", role).where("isRead", "==", false).orderBy("createdAt", "desc").limit(50).get();
  return snap.docs.map((doc) => fromFirestoreDoc<AppNotification>(doc));
}

export async function createPartnerAppNotification(input: { targetRole: "agent" | "manager" | "admin"; type: string; title: string; body?: string | null; actionUrl?: string | null }): Promise<void> {
  await firestore.collection("appNotifications").add(toFirestoreDoc({ targetRole: input.targetRole, type: input.type, title: input.title, body: input.body ?? null, actionUrl: input.actionUrl ?? null, isRead: false, createdAt: new Date() }));
}

export async function markPartnerAppNotificationRead(id: string | number): Promise<void> {
  await firestore.collection("appNotifications").doc(String(id)).update({ isRead: true });
}

export async function getInactivePartners(days = 30) {
  const threshold = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  try {
    const snap = await firestore.collection("referralCodes").where("enabled", "==", true).get();
    return snap.docs
      .map(d => ({ id: d.id, ...d.data(), inactiveDays: days }))
      .filter((p: any) => !p.lastActiveAt || (p.lastActiveAt.toDate && p.lastActiveAt.toDate() < threshold));
  } catch {
    return [];
  }
}
