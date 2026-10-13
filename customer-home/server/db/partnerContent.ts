import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import {
  type ContentItem,
  type ContentType,
  type Campaign,
} from "./partnerContentSchemas.js";

export * from "./partnerContentSchemas.js";

function toFirestoreDoc<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val === undefined) continue;
    if (val instanceof Date) {
      result[key] = Timestamp.fromDate(val);
    } else if (val !== null && typeof val === "object" && !Array.isArray(val) && !(val instanceof Timestamp)) {
      result[key] = toFirestoreDoc(val as Record<string, unknown>);
    } else {
      result[key] = val;
    }
  }
  return result;
}

function fromFirestoreDoc<T>(doc: FirebaseFirestore.DocumentSnapshot): T {
  const data = doc.data() ?? {};
  const convert = (val: unknown): unknown => {
    if (!val) return val;
    if (val instanceof Timestamp || typeof (val as { toDate?: unknown }).toDate === "function") {
      return (val as Timestamp).toDate();
    }
    if (Array.isArray(val)) return val.map(convert);
    if (typeof val === "object") {
      const res: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        res[k] = convert(v);
      }
      return res;
    }
    return val;
  };
  return { id: doc.id, ...(convert(data) as Record<string, unknown>) } as T;
}

export async function listContent(
  type?: ContentType,
  locale = "ko",
  publishedOnly = false
): Promise<ContentItem[]> {
  let query: FirebaseFirestore.Query = firestore.collection("contentItems");
  if (locale) query = query.where("locale", "==", locale);
  if (type) query = query.where("contentType", "==", type);
  if (publishedOnly) query = query.where("published", "==", true);
  const snap = await query.get();
  return snap.docs.map((doc) => fromFirestoreDoc<ContentItem>(doc)).sort((a, b) => {
    const orderDiff = (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
    if (orderDiff !== 0) return orderDiff;
    const timeA = a.createdAt instanceof Date ? a.createdAt.getTime() : 0;
    const timeB = b.createdAt instanceof Date ? b.createdAt.getTime() : 0;
    return timeB - timeA;
  });
}

export async function upsertContent(input: {
  id?: string | number;
  contentType: ContentType;
  locale?: string;
  title: string;
  summary?: string | null;
  body?: string | null;
  tags?: string | null;
  region?: string | null;
  resourceUrl?: string | null;
  eventStartsAt?: Date | null;
  eventEndsAt?: Date | null;
  published: boolean;
  sortOrder?: number;
}): Promise<string | number> {
  const now = new Date();
  const locale = input.locale ?? "ko";
  if (input.id !== undefined && input.id !== null) {
    const docId = String(input.id);
    const { id: _id, ...rest } = input;
    await firestore.collection("contentItems").doc(docId).set(
      toFirestoreDoc({ ...rest, locale, updatedAt: now }),
      { merge: true }
    );
    return input.id;
  }
  const { id: _id, ...rest } = input;
  const docRef = await firestore.collection("contentItems").add(
    toFirestoreDoc({
      ...rest,
      locale,
      sortOrder: input.sortOrder ?? 0,
      published: input.published ?? false,
      createdAt: now,
      updatedAt: now,
    })
  );
  return docRef.id;
}

export async function listCampaigns(): Promise<Campaign[]> {
  const snap = await firestore.collection("campaigns").orderBy("createdAt", "desc").get();
  return snap.docs.map((doc) => fromFirestoreDoc<Campaign>(doc));
}

export async function getCampaign(slug: string): Promise<Campaign | null> {
  const snap = await firestore
    .collection("campaigns")
    .where("slug", "==", slug)
    .where("enabled", "==", true)
    .limit(1)
    .get();
  const firstDoc = snap.docs[0];
  return snap.empty || !firstDoc ? null : fromFirestoreDoc<Campaign>(firstDoc);
}

export async function upsertCampaign(input: {
  id?: string | number;
  name: string;
  slug: string;
  headline: string;
  subheadline?: string | null;
  referralCode?: string | null;
  utmCampaign?: string | null;
  spendKrw: number;
  enabled: boolean;
}): Promise<string | number> {
  const now = new Date();
  if (input.id !== undefined && input.id !== null) {
    const docId = String(input.id);
    const { id: _id, ...rest } = input;
    await firestore.collection("campaigns").doc(docId).set(
      toFirestoreDoc({ ...rest, updatedAt: now }),
      { merge: true }
    );
    return input.id;
  }
  const { id: _id, ...rest } = input;
  const docRef = await firestore.collection("campaigns").add(
    toFirestoreDoc({
      ...rest,
      spendKrw: input.spendKrw ?? 0,
      enabled: input.enabled ?? true,
      createdAt: now,
      updatedAt: now,
    })
  );
  return docRef.id;
}

export async function setCampaignEnabled(id: string, enabled: boolean): Promise<void> {
  await firestore.collection("campaigns").doc(id).update({ enabled, updatedAt: Timestamp.fromDate(new Date()) });
}
