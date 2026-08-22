import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";

export interface PartnerHeroSlide {
  id: string;
  imageUrl: string;
  alt: string;
  eyebrow: string;
  headline: string;
  order: number;
  enabled: boolean;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface PartnerCareerCard {
  id: string;
  imageUrl: string;
  alt: string;
  pretext: string;
  title: string;
  story: string;
  tag: string;
  order: number;
  enabled: boolean;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

function convertDoc<T>(doc: FirebaseFirestore.DocumentSnapshot): T {
  const data = doc.data() ?? {};
  const convertValue = (val: unknown): unknown => {
    if (!val) return val;
    if (val instanceof Timestamp || typeof (val as { toDate?: unknown }).toDate === "function") {
      return (val as Timestamp).toDate();
    }
    if (Array.isArray(val)) return val.map(convertValue);
    if (typeof val === "object") {
      const res: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        res[k] = convertValue(v);
      }
      return res;
    }
    return val;
  };
  return { id: doc.id, ...(convertValue(data) as Record<string, unknown>) } as T;
}

export async function listHeroSlides(): Promise<PartnerHeroSlide[]> {
  const snap = await firestore.collection("partnerHeroSlides").orderBy("order", "asc").get();
  return snap.docs.map((doc) => convertDoc<PartnerHeroSlide>(doc));
}

export async function upsertHeroSlide(
  slide: Omit<PartnerHeroSlide, "id" | "createdAt" | "updatedAt"> & { id?: string }
): Promise<PartnerHeroSlide> {
  const collectionRef = firestore.collection("partnerHeroSlides");
  const docRef = slide.id ? collectionRef.doc(slide.id) : collectionRef.doc();
  const now = Timestamp.now();
  const existing = slide.id ? (await docRef.get()).data() : null;

  const dataToSave = {
    imageUrl: slide.imageUrl,
    alt: slide.alt ?? "",
    eyebrow: slide.eyebrow ?? "",
    headline: slide.headline,
    order: slide.order ?? 0,
    enabled: slide.enabled ?? true,
    updatedAt: now,
    createdAt: existing?.createdAt ?? now,
  };

  await docRef.set(dataToSave, { merge: true });
  const saved = await docRef.get();
  return convertDoc<PartnerHeroSlide>(saved);
}

export async function deleteHeroSlide(id: string): Promise<void> {
  await firestore.collection("partnerHeroSlides").doc(id).delete();
}

export async function listCareerCards(): Promise<PartnerCareerCard[]> {
  const snap = await firestore.collection("partnerCareerCards").orderBy("order", "asc").get();
  return snap.docs.map((doc) => convertDoc<PartnerCareerCard>(doc));
}

export async function upsertCareerCard(
  card: Omit<PartnerCareerCard, "id" | "createdAt" | "updatedAt"> & { id?: string }
): Promise<PartnerCareerCard> {
  const collectionRef = firestore.collection("partnerCareerCards");
  const docRef = card.id ? collectionRef.doc(card.id) : collectionRef.doc();
  const now = Timestamp.now();
  const existing = card.id ? (await docRef.get()).data() : null;

  const dataToSave = {
    imageUrl: card.imageUrl ?? "",
    alt: card.alt ?? "",
    pretext: card.pretext ?? "",
    title: card.title,
    story: card.story ?? "",
    tag: card.tag ?? "",
    order: card.order ?? 0,
    enabled: card.enabled ?? true,
    updatedAt: now,
    createdAt: existing?.createdAt ?? now,
  };

  await docRef.set(dataToSave, { merge: true });
  const saved = await docRef.get();
  return convertDoc<PartnerCareerCard>(saved);
}

export async function deleteCareerCard(id: string): Promise<void> {
  await firestore.collection("partnerCareerCards").doc(id).delete();
}
