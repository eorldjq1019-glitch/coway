import { firestore } from "../_core/firestore.js";
import { PARTNER_HERO_SLIDES, PARTNER_CAREER_CARDS } from "../../shared/collections.js";

export type PublicHeroSlide = {
  id: string;
  imageUrl: string;
  alt: string;
  eyebrow: string;
  headline: string;
  statLine?: string;
  order: number;
  enabled: boolean;
};

export type PublicCareerCard = {
  id: string;
  imageUrl: string;
  alt: string;
  pretext: string;
  title: string;
  story: string;
  tag: string;
  order: number;
  enabled: boolean;
};

export async function listPublicHeroSlides(): Promise<PublicHeroSlide[]> {
  const snap = await firestore
    .collection(PARTNER_HERO_SLIDES)
    .where("enabled", "==", true)
    .get();

  return snap.docs
    .map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        imageUrl: (data.imageUrl as string) ?? "",
        alt: (data.alt as string) ?? "",
        eyebrow: (data.eyebrow as string) ?? "",
        headline: (data.headline as string) ?? "",
        statLine: (data.statLine as string) ?? undefined,
        order: typeof data.order === "number" ? data.order : 0,
        enabled: data.enabled === true,
      };
    })
    .sort((a, b) => a.order - b.order);
}

export async function listPublicCareerCards(): Promise<PublicCareerCard[]> {
  const snap = await firestore
    .collection(PARTNER_CAREER_CARDS)
    .where("enabled", "==", true)
    .get();

  return snap.docs
    .map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        imageUrl: (data.imageUrl as string) ?? "",
        alt: (data.alt as string) ?? "",
        pretext: (data.pretext as string) ?? "",
        title: (data.title as string) ?? "",
        story: (data.story as string) ?? "",
        tag: (data.tag as string) ?? "",
        order: typeof data.order === "number" ? data.order : 0,
        enabled: data.enabled === true,
      };
    })
    .sort((a, b) => a.order - b.order);
}
