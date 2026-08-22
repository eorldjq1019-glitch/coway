import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import type { PartnerSiteSettingsInput } from "../partnerSchemas.js";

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
  const [kakaoChannelUrl, messagingProvider, heroTopEarning, heroAvgEarning, heroOfficeWorkerAvg] =
    await Promise.all([
      partnerGetSetting("kakaoChannelUrl"),
      partnerGetSetting("messagingProvider"),
      partnerGetSetting("heroTopEarning"),
      partnerGetSetting("heroAvgEarning"),
      partnerGetSetting("heroOfficeWorkerAvg"),
    ]);

  const validProviders = ["unconfigured", "solapi", "aligo", "twilio", "webhook"] as const;
  const provider = validProviders.includes(messagingProvider as any)
    ? (messagingProvider as (typeof validProviders)[number])
    : "unconfigured";

  return {
    kakaoChannelUrl,
    messagingProvider: provider,
    heroTopEarning,
    heroAvgEarning,
    heroOfficeWorkerAvg,
  };
}

export async function updatePartnerSiteSettings(input: PartnerSiteSettingsInput): Promise<void> {
  await Promise.all([
    partnerUpsertSetting("kakaoChannelUrl", input.kakaoChannelUrl),
    partnerUpsertSetting("messagingProvider", input.messagingProvider),
    partnerUpsertSetting("heroTopEarning", input.heroTopEarning),
    partnerUpsertSetting("heroAvgEarning", input.heroAvgEarning),
    partnerUpsertSetting("heroOfficeWorkerAvg", input.heroOfficeWorkerAvg),
  ]);
}
