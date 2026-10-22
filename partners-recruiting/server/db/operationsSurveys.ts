import { randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { fromFirestoreDoc } from "./operationsTypes.js";
import { LEAD_SURVEYS, CONSULTATIONS, ONBOARDING_PROGRESS } from "../../shared/collections.js";
import { lookupUserName } from "./userNameLookup.js";
import { hashLeadToken } from "../../shared/tokenHash.js";

export const PORTAL_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export async function createLeadSurvey(consultationId: string | number) {
  const accessToken = randomUUID();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  await firestore.collection(LEAD_SURVEYS).add({
    consultationId: String(consultationId),
    accessToken,
    createdAt: Timestamp.fromDate(now),
    expiresAt: Timestamp.fromDate(expiresAt),
  });
  return accessToken;
}

export async function getLeadSurvey(accessToken: string) {
  const snap = await firestore.collection(LEAD_SURVEYS).where("accessToken", "==", accessToken).limit(1).get();
  if (snap.empty) return null;
  const survey = fromFirestoreDoc<{
    id: string;
    consultationId: string;
    accessToken: string;
    score?: number | null;
    feedback?: string | null;
    submittedAt?: Date | null;
    createdAt: Date;
    expiresAt?: Date | null;
  }>(snap.docs[0]);
  if (survey.expiresAt && new Date(survey.expiresAt).getTime() < Date.now()) {
    return null;
  }
  return survey;
}

export async function submitLeadSurvey(accessToken: string, score: number, feedback?: string) {
  const snap = await firestore.collection(LEAD_SURVEYS).where("accessToken", "==", accessToken).limit(1).get();
  if (snap.empty) throw new TRPCError({ code: "NOT_FOUND", message: "설문 정보를 찾을 수 없습니다." });
  await snap.docs[0].ref.update({
    score,
    feedback: feedback ?? null,
    submittedAt: Timestamp.fromDate(new Date()),
  });
}

export async function getCustomerPortal(customerToken: string) {
  if (!customerToken) return null;
  const hash = hashLeadToken(customerToken);
  const snap = await firestore.collection(CONSULTATIONS).where("customerTokenHash", "==", hash).limit(1).get();
  if (snap.empty) return null;
  const leadData = fromFirestoreDoc<{
    id: string;
    status?: string;
    priority?: string;
    preferredTime?: string;
    preferredTimeSlot?: string | null;
    preferredContactMethod?: string;
    nextFollowUpAt?: Date | null;
    createdAt?: Date;
    assignedToUserId?: string | number | null;
    portalExpiresAt?: Date | null;
  }>(snap.docs[0]);

  if (leadData.portalExpiresAt) {
    const exp = new Date(leadData.portalExpiresAt).getTime();
    if (isNaN(exp) || exp < Date.now()) return null;
  } else {
    if (!leadData.createdAt) return null;
    const created = new Date(leadData.createdAt).getTime();
    if (isNaN(created) || created + PORTAL_TTL_MS < Date.now()) return null;
  }

  const assigneeName = await lookupUserName(leadData.assignedToUserId);

  const lead = {
    id: leadData.id,
    status: leadData.status ?? "new",
    priority: leadData.priority ?? "normal",
    preferredTime: leadData.preferredTime ?? "",
    preferredTimeSlot: leadData.preferredTimeSlot ?? null,
    preferredContactMethod: leadData.preferredContactMethod ?? "전화",
    nextFollowUpAt: leadData.nextFollowUpAt ?? null,
    createdAt: leadData.createdAt ?? new Date(),
    assigneeName,
  };

  const progressSnap = await firestore.collection(ONBOARDING_PROGRESS).where("consultationId", "==", lead.id).get();
  const progress = progressSnap.docs.map((d) => {
    const data = fromFirestoreDoc<{ taskKey: string; completedAt?: Date | null }>(d);
    return { taskKey: data.taskKey, completedAt: data.completedAt ?? null };
  });

  return { lead, progress };
}

export async function toggleOnboardingTask(consultationId: string | number, taskKey: string, completed: boolean) {
  const leadId = String(consultationId);
  const snap = await firestore.collection(ONBOARDING_PROGRESS).where("consultationId", "==", leadId).where("taskKey", "==", taskKey).limit(1).get();
  const completedAt = completed ? Timestamp.fromDate(new Date()) : null;
  if (!snap.empty) {
    await snap.docs[0].ref.update({ completedAt });
  } else {
    await firestore.collection(ONBOARDING_PROGRESS).add({
      consultationId: leadId,
      taskKey,
      completedAt,
      createdAt: Timestamp.fromDate(new Date()),
    });
  }
}
