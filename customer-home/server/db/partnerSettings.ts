import { Timestamp } from "firebase-admin/firestore";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import type { CommissionConfig, PartnerSiteSettingsInput } from "../partnerSchemas.js";
import { captureServerError } from "../_core/monitoring.js";
import { toKstDateString, monthKeyKst } from "../../shared/kst.js";
import { OPERATOR_NOTIFICATIONS } from "../../shared/collections.js";
import { normalizeCommissionTable, resolveCommissionTier, type CommissionTierRow, COMMISSION_TRACKS } from "../../shared/commissionTiers.js";

export async function partnerGetSetting(settingKey: string): Promise<string> {
  const doc = await firestore.collection("siteSettings").doc(settingKey).get();
  if (doc.exists) return (doc.data()?.settingValue as string | undefined) ?? "";
  const snap = await firestore.collection("siteSettings").where("settingKey", "==", settingKey).limit(1).get();
  return (snap.docs[0]?.data()?.settingValue as string | undefined) ?? "";
}

export async function partnerUpsertSetting(settingKey: string, settingValue: string): Promise<void> {
  await firestore.collection("siteSettings").doc(settingKey).set({ settingKey, settingValue, updatedAt: Timestamp.fromDate(new Date()) }, { merge: true });
}

export async function getPartnerSiteSettings(): Promise<PartnerSiteSettingsInput> {
  const [
    kakaoChannelUrl, messagingProvider, heroTopEarning, heroAvgEarning, heroOfficeWorkerAvg,
    claimsRaw, commissionRaw, heroEyebrow, heroHeadline, heroStatLine, applyLockedWeekdaysRaw,
    applyContactMethodsRaw,
  ] = await Promise.all([
    partnerGetSetting("kakaoChannelUrl"), partnerGetSetting("messagingProvider"),
    partnerGetSetting("heroTopEarning"), partnerGetSetting("heroAvgEarning"),
    partnerGetSetting("heroOfficeWorkerAvg"), partnerGetSetting("recruitingClaims"),
    partnerGetSetting("commission"), partnerGetSetting("heroEyebrow"),
    partnerGetSetting("heroHeadline"), partnerGetSetting("heroStatLine"),
    partnerGetSetting("applyLockedWeekdays"), partnerGetSetting("applyContactMethods"),
  ]);

  const validProviders = ["unconfigured", "solapi", "aligo", "twilio", "webhook"] as const;
  const provider = validProviders.includes(messagingProvider as any) ? (messagingProvider as (typeof validProviders)[number]) : "unconfigured";
  let commission = null, recruitingClaims: any = null, applyLockedWeekdays: number[] = [];
  let applyContactMethods: ("전화" | "문자 메시지" | "카카오톡")[] = ["전화", "문자 메시지", "카카오톡"];
  try { if (commissionRaw) commission = JSON.parse(commissionRaw); } catch (e) { captureServerError(e, { stage: "partnerSettings.getPartnerSiteSettings.commission" }); }
  try { if (claimsRaw) recruitingClaims = JSON.parse(claimsRaw); } catch (e) { captureServerError(e, { stage: "partnerSettings.getPartnerSiteSettings.recruitingClaims" }); }
  if (applyLockedWeekdaysRaw) {
    try {
      const parsed = JSON.parse(applyLockedWeekdaysRaw);
      if (Array.isArray(parsed) && parsed.every((n) => typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 6)) {
        applyLockedWeekdays = parsed.filter((v: number, i: number, a: number[]) => a.indexOf(v) === i).sort((a: number, b: number) => a - b);
      }
    } catch (e) { captureServerError(e, { stage: "partnerSettings.getPartnerSiteSettings.applyLockedWeekdays" }); }
  }
  if (applyContactMethodsRaw) {
    try {
      const parsed = JSON.parse(applyContactMethodsRaw);
      const validOrder = ["전화", "문자 메시지", "카카오톡"] as const;
      if (Array.isArray(parsed)) {
        const filtered = validOrder.filter((m) => parsed.includes(m));
        if (filtered.length >= 1 && filtered.length <= 3) {
          applyContactMethods = filtered;
        }
      }
    } catch (e) { captureServerError(e, { stage: "partnerSettings.getPartnerSiteSettings.applyContactMethods" }); }
  }

  return {
    kakaoChannelUrl, messagingProvider: provider, heroTopEarning, heroAvgEarning, heroOfficeWorkerAvg,
    evidenceNote: recruitingClaims?.evidenceNote ?? "", selfRentalAllowed: recruitingClaims?.selfRentalAllowed ?? true,
    commission, recruitingClaims, heroEyebrow: heroEyebrow || undefined,
    heroHeadline: heroHeadline || undefined, heroStatLine: heroStatLine || undefined, applyLockedWeekdays,
    applyContactMethods,
  };
}

export async function updatePartnerSiteSettings(input: PartnerSiteSettingsInput): Promise<void> {
  const recruitingClaimsData = {
    supportMaxAmount: input.recruitingClaims?.supportMaxAmount ?? null,
    supportCondition: input.recruitingClaims?.supportCondition ?? "",
    asOf: input.recruitingClaims?.asOf || input.commission?.asOf || monthKeyKst(),
    evidenceNote: input.recruitingClaims?.evidenceNote ?? input.evidenceNote ?? "",
    selfRentalAllowed: input.selfRentalAllowed ?? true,
  };
  const batch = firestore.batch();
  const updatedAt = Timestamp.fromDate(new Date());
  const setSetting = (settingKey: string, settingValue: string) => {
    batch.set(firestore.collection("siteSettings").doc(settingKey), { settingKey, settingValue, updatedAt }, { merge: true });
  };
  setSetting("kakaoChannelUrl", input.kakaoChannelUrl ?? "");
  setSetting("messagingProvider", input.messagingProvider ?? "unconfigured");
  setSetting("heroTopEarning", input.heroTopEarning ?? "");
  setSetting("heroAvgEarning", input.heroAvgEarning ?? "");
  setSetting("heroOfficeWorkerAvg", input.heroOfficeWorkerAvg ?? "");
  setSetting("recruitingClaims", JSON.stringify(recruitingClaimsData));
  if (input.commission !== undefined) setSetting("commission", input.commission ? JSON.stringify(input.commission) : "");
  if (input.heroEyebrow !== undefined) setSetting("heroEyebrow", input.heroEyebrow.trim());
  if (input.heroHeadline !== undefined) setSetting("heroHeadline", input.heroHeadline.trim());
  if (input.heroStatLine !== undefined) setSetting("heroStatLine", input.heroStatLine.trim());
  if (input.applyLockedWeekdays !== undefined) {
    const sorted = input.applyLockedWeekdays.filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b);
    setSetting("applyLockedWeekdays", JSON.stringify(sorted));
  }
  if (input.applyContactMethods !== undefined) {
    const validOrder = ["전화", "문자 메시지", "카카오톡"] as const;
    const sorted = validOrder.filter((m) => input.applyContactMethods?.includes(m));
    setSetting("applyContactMethods", JSON.stringify(sorted));
  }
  await batch.commit();
  await firestore.collection("siteSettings").doc("evidenceNote").delete().catch((e) => {
    captureServerError(e, { stage: "partnerSettings.deleteOldEvidenceNote" });
  });
}

export async function savePartnerCommission(commission: CommissionConfig): Promise<void> {
  await partnerUpsertSetting("commission", JSON.stringify(commission));
}

export interface CommissionTier { name: string; rate: number; minLeads: number; }
export const DEFAULT_COMMISSION_TIERS: CommissionTier[] = [
  { name: "Standard", rate: 0.10, minLeads: 0 }, { name: "Pro", rate: 0.12, minLeads: 5 }, { name: "Master", rate: 0.15, minLeads: 15 },
];

export class CommissionNotConfiguredError extends TRPCError {
  isCommissionUnset = true;
  constructor(message = "수수료 CMS 미설정") {
    super({ code: "SERVICE_UNAVAILABLE", message });
    this.name = "CommissionNotConfiguredError";
  }
}

export async function notifyCommissionUnsetOncePerDay(targetDate?: string): Promise<boolean> {
  const now = new Date(), dateStr = targetDate ?? toKstDateString(now), docId = `commission_tiers_missing_${dateStr}`;
  const docRef = firestore.collection(OPERATOR_NOTIFICATIONS).doc(docId);
  const existing = await docRef.get();
  if (existing.exists) return false;
  await docRef.set({
    type: "system", title: "수수료 정책 미설정 경고",
    message: "파트너스 수수료 기준(commission_tiers)이 CMS에 설정되지 않아 정산 기능이 일시 중단되었습니다. CMS에서 수수료 정책을 등록해 주세요.",
    recipientId: null, targetRoles: ["president", "super_admin"], branchId: null, readBy: [],
    createdAt: Timestamp.fromDate(now), updatedAt: Timestamp.fromDate(now),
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

export async function getCommissionTable(): Promise<CommissionTierRow[]> {
  const raw = await getCommissionTiers();
  const table = normalizeCommissionTable(raw);
  if (!table || !table.some((r) => r.track === "contract") || !table.some((r) => r.track === "referral")) {
    throw new CommissionNotConfiguredError("수수료 CMS 미설정: contract 및 referral 트랙이 모두 필요합니다.");
  }
  return table;
}

export interface CommissionBreakdown {
  grossAmount: number; contractCount: number; referralCount: number; contractPerUnit: number;
  referralPerUnit: number; contractGross: number; referralGross: number; perUnitKrw: number;
}

export function computeCommission(
  table: unknown, counts: number | { contract?: number; referral?: number; contracts?: number; referrals?: number }
): CommissionBreakdown {
  if (!Array.isArray(table) || table.length === 0) throw new CommissionNotConfiguredError("수수료 CMS 미설정");
  const hasContract = table.some((r: any) => r?.track === "contract" || (!r?.track && (r?.minCount !== undefined || r?.minLeads !== undefined)));
  const hasReferral = table.some((r: any) => r?.track === "referral");
  if (!hasContract || !hasReferral) throw new CommissionNotConfiguredError("수수료 CMS 미설정");
  const normalized = normalizeCommissionTable(table);
  if (!normalized) throw new CommissionNotConfiguredError("수수료 CMS 미설정");
  const contractCount = typeof counts === "number" ? Math.max(0, Math.floor(counts)) : Math.max(0, Math.floor(counts.contracts ?? counts.contract ?? 0));
  const referralCount = typeof counts === "number" ? 0 : Math.max(0, Math.floor(counts.referrals ?? counts.referral ?? 0));
  const contractTier = resolveCommissionTier(COMMISSION_TRACKS[0], contractCount, normalized);
  const referralTier = resolveCommissionTier(COMMISSION_TRACKS[1], referralCount, normalized);
  if (!contractTier || !referralTier) throw new CommissionNotConfiguredError("수수료 CMS 미설정");
  const contractPerUnit = contractTier.perUnitKrw, referralPerUnit = referralTier.perUnitKrw;
  const contractGross = contractCount * contractPerUnit, referralGross = referralCount * referralPerUnit;
  return { grossAmount: contractGross + referralGross, contractCount, referralCount, contractPerUnit, referralPerUnit, contractGross, referralGross, perUnitKrw: contractPerUnit };
}

export async function computeCurrentCommission(
  counts: number | { contract?: number; referral?: number; contracts?: number; referrals?: number }
): Promise<CommissionBreakdown> {
  const table = await getCommissionTable();
  return computeCommission(table, counts);
}
