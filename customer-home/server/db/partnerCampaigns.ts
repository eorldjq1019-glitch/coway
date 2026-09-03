import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";

export interface PartnerCampaign {
  id: string;
  name: string;
  slug: string;
  channel: string;
  targetAudience?: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CampaignConversionStats {
  slug: string;
  visits: number;
  formStarts: number;
  submissions: number;
  conversionRate: number; // % (submissions / visits * 100)
}

export async function listPartnerCampaigns(): Promise<PartnerCampaign[]> {
  try {
    const snap = await firestore.collection("partnerCampaigns").orderBy("createdAt", "desc").get();
    return snap.docs.map((doc) => {
      const d = doc.data();
      return {
        id: doc.id,
        name: d.name || "",
        slug: d.slug || "",
        channel: d.channel || "sns",
        targetAudience: d.targetAudience,
        utmSource: d.utmSource || "partners",
        utmMedium: d.utmMedium || "cpc",
        utmCampaign: d.utmCampaign || d.slug || "",
        isActive: d.isActive !== false,
        createdAt: d.createdAt?.toDate ? d.createdAt.toDate() : new Date(),
        updatedAt: d.updatedAt?.toDate ? d.updatedAt.toDate() : new Date(),
      };
    });
  } catch {
    return [];
  }
}

export async function getCampaignConversions(slug: string): Promise<CampaignConversionStats> {
  try {
    const eventsSnap = await firestore
      .collection("trackingEvents")
      .where("utmCampaign", "==", slug)
      .get();

    let visits = 0;
    let formStarts = 0;
    let submissions = 0;

    eventsSnap.docs.forEach((doc) => {
      const type = doc.data().eventType;
      if (type === "page_view" || type === "campaign_visit") visits += 1;
      else if (type === "form_started") formStarts += 1;
      else if (type === "form_submitted" || type === "apply_complete") submissions += 1;
    });

    const rate = visits > 0 ? Math.round((submissions / visits) * 1000) / 10 : 0;

    return {
      slug,
      visits,
      formStarts,
      submissions,
      conversionRate: rate,
    };
  } catch {
    return {
      slug,
      visits: 0,
      formStarts: 0,
      submissions: 0,
      conversionRate: 0,
    };
  }
}

export async function createPartnerCampaign(input: Omit<PartnerCampaign, "id" | "createdAt" | "updatedAt">): Promise<string> {
  const now = new Date();
  const ref = await firestore.collection("partnerCampaigns").add({
    ...input,
    createdAt: Timestamp.fromDate(now),
    updatedAt: Timestamp.fromDate(now),
  });
  return ref.id;
}
