import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js"; import { CONTENT_ITEMS, CAMPAIGNS, APP_NOTIFICATIONS, CONSULTATIONS, TRACKING_EVENTS } from "../../shared/collections.js";

export const contentTypes = ["education", "resource", "notice", "event", "region", "product", "comparison", "faq", "testimonial"] as const;
export type ContentType = (typeof contentTypes)[number];

export type ContentItem = {
  id: string; contentType: ContentType; locale: string; title: string; summary?: string | null;
  body?: string | null; tags?: string | null; region?: string | null; resourceUrl?: string | null;
  eventStartsAt?: Date | null; eventEndsAt?: Date | null; published: boolean; sortOrder: number;
  category?: string | null; asOf?: string | null; consentRecordedAt?: Date | null; role?: string | null;
  name?: string | null; quote?: string | null; question?: string | null; answer?: string | null;
  createdAt: Date; updatedAt: Date;
};

export type Campaign = {
  id: string; name: string; slug: string; headline: string; subheadline?: string | null;
  referralCode?: string | null; utmCampaign?: string | null; spendKrw: number; enabled: boolean;
  createdAt: Date; updatedAt?: Date;
};

export type AppNotification = {
  id: string; targetRole: "agent" | "manager" | "admin"; type: string; title: string;
  body?: string | null; actionUrl?: string | null; isRead: boolean; createdAt: Date;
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

export async function listContent(type?: ContentType, locale = "ko", publishedOnly = false): Promise<ContentItem[]> {
  let query: FirebaseFirestore.Query = firestore.collection(CONTENT_ITEMS);
  if (locale) query = query.where("locale", "==", locale);
  if (type) query = query.where("contentType", "==", type);
  if (publishedOnly) query = query.where("published", "==", true);
  const snap = await query.get();
  return snap.docs
    .map((doc) => fromFirestoreDoc<ContentItem>(doc))
    .filter((item) => !publishedOnly || item.contentType !== "testimonial" || Boolean(item.consentRecordedAt))
    .sort((a, b) => ((a.sortOrder ?? 0) - (b.sortOrder ?? 0)) || ((b.createdAt instanceof Date ? b.createdAt.getTime() : 0) - (a.createdAt instanceof Date ? a.createdAt.getTime() : 0)));
}

export async function upsertContent(input: {
  id?: string | number; contentType: ContentType; locale: string; title: string; summary?: string | null;
  body?: string | null; tags?: string | null; region?: string | null; resourceUrl?: string | null;
  eventStartsAt?: Date | null; eventEndsAt?: Date | null; published: boolean; sortOrder?: number;
  category?: string | null; asOf?: string | null; consentRecordedAt?: Date | null; role?: string | null;
  name?: string | null; quote?: string | null; question?: string | null; answer?: string | null;
}): Promise<string | number> {
  const now = new Date();
  const { id, ...rest } = input;
  if (id !== undefined && id !== null) {
    await firestore.collection(CONTENT_ITEMS).doc(String(id)).set(toFirestoreDoc({ ...rest, updatedAt: now }), { merge: true });
    return id;
  }
  const docRef = await firestore.collection(CONTENT_ITEMS).add(
    toFirestoreDoc({ ...rest, sortOrder: input.sortOrder ?? 0, published: input.published ?? false, createdAt: now, updatedAt: now })
  );
  return docRef.id;
}

export async function listCampaigns(): Promise<Campaign[]> {
  const snap = await firestore.collection(CAMPAIGNS).orderBy("createdAt", "desc").get();
  return snap.docs.map((doc) => fromFirestoreDoc<Campaign>(doc));
}

export async function getCampaign(slug: string): Promise<Campaign | null> {
  const snap = await firestore.collection(CAMPAIGNS).where("slug", "==", slug).where("enabled", "==", true).limit(1).get();
  return snap.empty || !snap.docs[0] ? null : fromFirestoreDoc<Campaign>(snap.docs[0]);
}

export async function upsertCampaign(input: {
  id?: string | number; name: string; slug: string; headline: string; subheadline?: string | null;
  referralCode?: string | null; utmCampaign?: string | null; spendKrw: number; enabled: boolean;
}): Promise<string | number> {
  const now = new Date();
  if (input.id !== undefined && input.id !== null) {
    const docId = String(input.id);
    const { id: _id, ...rest } = input;
    await firestore.collection(CAMPAIGNS).doc(docId).set(toFirestoreDoc({ ...rest, updatedAt: now }), { merge: true });
    return input.id;
  }
  const { id: _id, ...rest } = input;
  const docRef = await firestore.collection(CAMPAIGNS).add(
    toFirestoreDoc({ ...rest, spendKrw: input.spendKrw ?? 0, enabled: input.enabled ?? true, createdAt: now, updatedAt: now })
  );
  return docRef.id;
}

export async function listAppNotifications(role: "agent" | "manager" | "admin"): Promise<AppNotification[]> {
  const snap = await firestore.collection(APP_NOTIFICATIONS).where("targetRole", "==", role).where("isRead", "==", false).orderBy("createdAt", "desc").limit(50).get();
  return snap.docs.map((doc) => fromFirestoreDoc<AppNotification>(doc));
}

export async function createAppNotification(input: {
  targetRole: "agent" | "manager" | "admin"; type: string; title: string; body?: string | null; actionUrl?: string | null;
}): Promise<void> {
  await firestore.collection(APP_NOTIFICATIONS).add(
    toFirestoreDoc({ targetRole: input.targetRole, type: input.type, title: input.title, body: input.body ?? null, actionUrl: input.actionUrl ?? null, isRead: false, createdAt: new Date() })
  );
}

export async function markAppNotificationRead(id: string | number): Promise<void> {
  await firestore.collection(APP_NOTIFICATIONS).doc(String(id)).update({ isRead: true });
}

export async function getAdvancedAnalytics() {
  const [consultationsSnap, campaignsSnap, trackingSnap] = await Promise.all([
    firestore.collection(CONSULTATIONS).get(),
    firestore.collection(CAMPAIGNS).get(),
    firestore.collection(TRACKING_EVENTS).get(),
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
    consultationList.push({ status, utmCampaign: (data.utmCampaign as string | undefined) ?? undefined, referralCode: (data.referralCode as string | undefined) ?? undefined });
  });

  const campaignStats = campaignsSnap.docs.map((doc) => {
    const cData = doc.data();
    const id = doc.id;
    const name = (cData.name as string | undefined) ?? "";
    const slug = (cData.slug as string | undefined) ?? "";
    const spendKrw = (cData.spendKrw as number | undefined) ?? 0;
    const utmCampaign = (cData.utmCampaign as string | undefined) ?? null;
    const referralCode = (cData.referralCode as string | undefined) ?? null;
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
    return { id, name, slug, spendKrw, utmCampaign, referralCode, leads, completed };
  });

  const funnelMap = new Map<string, { key: string; visits: number; ctaClicks: number; formStarts: number; submitted: number }>();
  const sourceMap = new Map<string, { key: string; visits: number; ctaClicks: number; formStarts: number; submitted: number }>();

  trackingSnap.docs.forEach((doc) => {
    const row = doc.data();
    const key = (row.referralCode as string | undefined) || "직접 유입";
    const source = (row.utmSource as string | undefined) || "직접 유입";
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
