import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import type { PartnerSiteSettingsInput } from "../partnerSchemas.js";
import { captureServerError } from "../_core/monitoring.js";
import { toKstDateString } from "../../shared/kst.js";
import { OPERATOR_NOTIFICATIONS } from "../../shared/collections.js";
import { normalizeCommissionTable, type CommissionTierRow } from "../../shared/commissionTiers.js";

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

export class CommissionNotConfiguredError extends Error {
  isCommissionUnset = true;
  code = "COMMISSION_NOT_CONFIGURED";
  constructor(message = "파트너 수수료 정책(commission_tiers)이 CMS에 설정되지 않았습니다.") {
    super(message);
    this.name = "CommissionNotConfiguredError";
  }
}

export async function notifyCommissionUnsetOncePerDay(targetDate?: string): Promise<boolean> {
  const now = new Date();
  const dateStr = targetDate ?? toKstDateString(now);
  const docId = `commission_tiers_missing_${dateStr}`;
  const docRef = firestore.collection(OPERATOR_NOTIFICATIONS).doc(docId);
  const existing = await docRef.get();
  if (existing.exists) return false;
  await docRef.set({
    type: "system",
    title: "수수료 정책 미설정 경고",
    message: "파트너스 수수료 기준(commission_tiers)이 CMS에 설정되지 않아 정산 기능이 일시 중단되었습니다. CMS에서 수수료 정책을 등록해 주세요.",
    recipientId: null,
    targetRoles: ["president", "super_admin"],
    branchId: null,
    readBy: [],
    createdAt: Timestamp.fromDate(now),
    updatedAt: Timestamp.fromDate(now),
  });
  return true;
}

export async function getCommissionTiers(): Promise<CommissionTier[]> {
  try {
    const raw = await partnerGetSetting("commission_tiers");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    if (e instanceof CommissionNotConfiguredError) throw e;
    captureServerError(e, { stage: "partnerSettings.getCommissionTiers" });
  }
  await notifyCommissionUnsetOncePerDay();
  throw new CommissionNotConfiguredError();
}

export async function updateCommissionTiers(tiers: unknown): Promise<void> {
  await partnerUpsertSetting("commission_tiers", JSON.stringify(tiers));
}

/**
 * 갈래(계약·소개)별 단가표를 읽는다.
 *
 * 저장된 값이 예전 형식이면 계약 갈래로 옮기고 소개 구간을 채워 준다.
 * 아무것도 저장돼 있지 않으면 `getCommissionTiers`가 던지므로,
 * 여기서 조용히 기본 표로 넘어가 미설정을 감추는 일은 없다.
 */
export async function getCommissionTable(): Promise<CommissionTierRow[]> {
  const raw = await getCommissionTiers();
  const table = normalizeCommissionTable(raw);
  if (!table) throw new CommissionNotConfiguredError("저장된 커미션 단가표에서 건당 지급액을 읽을 수 없습니다.");
  return table;
}
