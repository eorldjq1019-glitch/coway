import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { OPERATOR_NOTIFICATIONS } from "../../shared/collections.js";
import { getSetting } from "./core.js";
import {
  getBusinessInfo,
  getCommissionConfig,
} from "./settingsConfig.js";
import {
  listPublicHeroSlides,
  listPublicCareerCards,
} from "./frontendContent.js";
import { listContent } from "./content.js";

export const REQUIRED_CMS_KEYS = [
  "slides",
  "cards",
  "faqs",
  "commission",
  "businessInfo",
  "heroTopEarning",
] as const;

export type RequiredCmsKey = (typeof REQUIRED_CMS_KEYS)[number];

export interface CmsCheckResult {
  missingKeys: RequiredCmsKey[];
  checkedAt: Date;
  notified: boolean;
  notificationId?: string;
}

export async function inspectRequiredCmsKeys(): Promise<RequiredCmsKey[]> {
  const [slides, cards, faqs, commission, businessInfo, heroTopEarning] =
    await Promise.all([
      listPublicHeroSlides().catch(() => null),
      listPublicCareerCards().catch(() => null),
      listContent("faq", "ko").catch(() => null),
      getCommissionConfig().catch(() => null),
      getBusinessInfo().catch(() => null),
      getSetting("heroTopEarning").catch(() => null),
    ]);

  const missing: RequiredCmsKey[] = [];

  if (!slides || slides.length === 0) missing.push("slides");
  if (!cards || cards.length === 0) missing.push("cards");
  if (!faqs || faqs.length === 0) missing.push("faqs");
  if (!commission || commission.perUnitKrw == null) missing.push("commission");
  if (!businessInfo || Object.keys(businessInfo).length === 0) {
    missing.push("businessInfo");
  }
  if (!heroTopEarning || heroTopEarning.trim().length === 0) {
    missing.push("heroTopEarning");
  }

  return missing;
}

export async function runCmsNightCheck(
  targetDate?: string
): Promise<CmsCheckResult> {
  const now = new Date();
  const dateStr =
    targetDate ??
    new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const missingKeys = await inspectRequiredCmsKeys();

  if (missingKeys.length === 0) {
    return { missingKeys: [], checkedAt: now, notified: false };
  }

  const docId = `cms_missing_${dateStr}`;
  const docRef = firestore.collection(OPERATOR_NOTIFICATIONS).doc(docId);
  const existing = await docRef.get();

  if (existing.exists) {
    return {
      missingKeys,
      checkedAt: now,
      notified: false,
      notificationId: docId,
    };
  }

  await docRef.set({
    type: "system",
    title: "CMS 필수 항목 미입력 알림",
    message: `필수 CMS 항목이 미입력되었습니다: ${missingKeys.join(", ")}`,
    recipientId: null,
    targetRoles: ["agent", "manager", "president", "super_admin"],
    branchId: null,
    readBy: [],
    missingKeys,
    createdAt: Timestamp.fromDate(now),
    updatedAt: Timestamp.fromDate(now),
  });

  return {
    missingKeys,
    checkedAt: now,
    notified: true,
    notificationId: docId,
  };
}
