import { randomUUID } from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { fromFirestoreDoc } from "./partnerTypes.js";

export async function createLeadSurvey(consultationId: string | number): Promise<string> {
  const accessToken = randomUUID();
  await firestore.collection("leadSurveys").add({
    consultationId: String(consultationId),
    accessToken,
    createdAt: Timestamp.fromDate(new Date()),
  });
  return accessToken;
}

export async function getLeadSurvey(accessToken: string) {
  const snap = await firestore.collection("leadSurveys").where("accessToken", "==", accessToken).limit(1).get();
  if (snap.empty) return null;
  return fromFirestoreDoc<{
    id: string;
    consultationId: string;
    accessToken: string;
    score?: number | null;
    feedback?: string | null;
    submittedAt?: Date | null;
    createdAt: Date;
  }>(snap.docs[0]);
}

export async function submitLeadSurvey(accessToken: string, score: number, feedback?: string): Promise<void> {
  const snap = await firestore.collection("leadSurveys").where("accessToken", "==", accessToken).limit(1).get();
  if (snap.empty) throw new Error("설문 정보를 찾을 수 없습니다.");
  await snap.docs[0].ref.update({
    score,
    feedback: feedback ?? null,
    submittedAt: Timestamp.fromDate(new Date()),
  });
}

export async function getCustomerPortal(customerToken: string) {
  const snap = await firestore.collection("consultations").where("customerToken", "==", customerToken).limit(1).get();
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
  }>(snap.docs[0]);

  let assigneeName: string | null = null;
  if (leadData.assignedToUserId) {
    const userSnap = await firestore.collection("users").doc(String(leadData.assignedToUserId)).get();
    if (userSnap.exists) assigneeName = (userSnap.data()?.name as string) ?? null;
  }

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

  const progressSnap = await firestore.collection("onboardingProgress").where("consultationId", "==", lead.id).get();
  const progress = progressSnap.docs.map((d) => {
    const data = fromFirestoreDoc<{ taskKey: string; completedAt?: Date | null }>(d);
    return { taskKey: data.taskKey, completedAt: data.completedAt ?? null };
  });

  return { lead, progress };
}

export async function toggleOnboardingTask(consultationId: string | number, taskKey: string, completed: boolean): Promise<void> {
  const leadId = String(consultationId);
  const snap = await firestore.collection("onboardingProgress").where("consultationId", "==", leadId).where("taskKey", "==", taskKey).limit(1).get();
  const completedAt = completed ? Timestamp.fromDate(new Date()) : null;
  if (!snap.empty) {
    await snap.docs[0].ref.update({ completedAt });
  } else {
    await firestore.collection("onboardingProgress").add({
      consultationId: leadId,
      taskKey,
      completedAt,
      createdAt: Timestamp.fromDate(new Date()),
    });
  }
}
