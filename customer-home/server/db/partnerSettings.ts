import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import type { PartnerSiteSettingsInput } from "../partnerSchemas.js";
import { captureServerError } from "../_core/monitoring.js";

export async function partnerGetSetting(settingKey: string): Promise<string> {
  const doc = await firestore.collection("siteSettings").doc(settingKey).get();
  if (doc.exists) {
    return (doc.data()?.settingValue as string | undefined) ?? "";
  }
  const snap = await firestore
    .collection("siteSettings")
    .where("settingKey", "==", settingKey)
    .limit(1)
    .get();
  const firstDoc = snap.docs[0];
  return (firstDoc?.data()?.settingValue as string | undefined) ?? "";
}

export async function partnerUpsertSetting(
  settingKey: string,
  settingValue: string
): Promise<void> {
  await firestore.collection("siteSettings").doc(settingKey).set(
    {
      settingKey,
      settingValue,
      updatedAt: Timestamp.fromDate(new Date()),
    },
    { merge: true }
  );
}

export async function getPartnerSiteSettings(): Promise<PartnerSiteSettingsInput> {
  const [kakaoChannelUrl, messagingProvider, heroTopEarning, heroAvgEarning, heroOfficeWorkerAvg, claimsRaw, commissionRaw] =
    await Promise.all([
      partnerGetSetting("kakaoChannelUrl"),
      partnerGetSetting("messagingProvider"),
      partnerGetSetting("heroTopEarning"),
      partnerGetSetting("heroAvgEarning"),
      partnerGetSetting("heroOfficeWorkerAvg"),
      partnerGetSetting("recruitingClaims"),
      partnerGetSetting("commission"),
    ]);

  const validProviders = ["unconfigured", "solapi", "aligo", "twilio", "webhook"] as const;
  const provider = validProviders.includes(messagingProvider as any)
    ? (messagingProvider as (typeof validProviders)[number])
    : "unconfigured";

  let commission = null;
  if (commissionRaw) {
    try {
      commission = JSON.parse(commissionRaw);
    } catch (e) {
      captureServerError(e, { stage: "partnerSettings.getPartnerSiteSettings.commission" });
    }
  }

  let recruitingClaims: any = null;
  if (claimsRaw) {
    try {
      recruitingClaims = JSON.parse(claimsRaw);
    } catch (e) {
      captureServerError(e, { stage: "partnerSettings.getPartnerSiteSettings.recruitingClaims" });
    }
  }

  return {
    kakaoChannelUrl,
    messagingProvider: provider,
    heroTopEarning,
    heroAvgEarning,
    heroOfficeWorkerAvg,
    evidenceNote: recruitingClaims?.evidenceNote ?? "",
    selfRentalAllowed: recruitingClaims?.selfRentalAllowed ?? true,
    commission,
    recruitingClaims,
  };
}

export async function updatePartnerSiteSettings(input: PartnerSiteSettingsInput): Promise<void> {
  const recruitingClaimsData = {
    supportMaxAmount: input.recruitingClaims?.supportMaxAmount ?? null,
    supportCondition: input.recruitingClaims?.supportCondition ?? "",
    asOf: input.recruitingClaims?.asOf || input.commission?.asOf || "2026-09",
    evidenceNote: input.recruitingClaims?.evidenceNote ?? input.evidenceNote ?? "",
    selfRentalAllowed: input.selfRentalAllowed ?? true,
  };

  await Promise.all([
    partnerUpsertSetting("kakaoChannelUrl", input.kakaoChannelUrl),
    partnerUpsertSetting("messagingProvider", input.messagingProvider),
    partnerUpsertSetting("heroTopEarning", input.heroTopEarning),
    partnerUpsertSetting("heroAvgEarning", input.heroAvgEarning),
    partnerUpsertSetting("heroOfficeWorkerAvg", input.heroOfficeWorkerAvg),
    partnerUpsertSetting("commission", input.commission ? JSON.stringify(input.commission) : ""),
    partnerUpsertSetting("recruitingClaims", JSON.stringify(recruitingClaimsData)),
    firestore.collection("siteSettings").doc("evidenceNote").delete().catch((e) => {
      captureServerError(e, { stage: "partnerSettings.deleteOldEvidenceNote" });
    }),
  ]);
}

export interface CommissionTier {
  name: string;
  rate: number;
  minLeads: number;
}

export const DEFAULT_COMMISSION_TIERS: CommissionTier[] = [
  { name: "Standard", rate: 0.10, minLeads: 0 },
  { name: "Pro", rate: 0.12, minLeads: 5 },
  { name: "Master", rate: 0.15, minLeads: 15 },
];

export async function getCommissionTiers(): Promise<CommissionTier[]> {
  try {
    const raw = await partnerGetSetting("commission_tiers");
    if (raw) return JSON.parse(raw);
  } catch (e) {
    captureServerError(e, { stage: "partnerSettings.getCommissionTiers" });
  }
  return DEFAULT_COMMISSION_TIERS;
}

export async function updateCommissionTiers(tiers: CommissionTier[]): Promise<void> {
  await partnerUpsertSetting("commission_tiers", JSON.stringify(tiers));
}
