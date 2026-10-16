import { randomUUID } from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { fromFirestoreDoc } from "./partnerTypes.js";
import { CONSULTATIONS } from "./collections.js";
import { hashLeadToken } from "../../shared/tokenHash.js";
import { buildUserNameMap } from "./userNameLookup.js";

export async function createLeadSurvey(consultationId: string | number): Promise<string> {
  const cid = String(consultationId);
  const fixedRef = firestore.collection("leadSurveys").doc(cid);
  const query = firestore.collection("leadSurveys").where("consultationId", "==", cid).limit(1);

  return firestore.runTransaction(async (tx) => {
    const fixedSnap = await tx.get(fixedRef);
    const querySnap = await tx.get(query);

    if (fixedSnap.exists) {
      const data = fixedSnap.data();
      if (data?.accessToken) return data.accessToken;
    }
    if (!querySnap.empty) {
      const data = querySnap.docs[0].data();
      if (data?.accessToken) return data.accessToken;
    }

    const accessToken = randomUUID();
    tx.create(fixedRef, {
      consultationId: cid,
      accessToken,
      createdAt: Timestamp.fromDate(new Date()),
    });
    return accessToken;
  });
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
  }>(snap.docs[0]);

  const assigneeName = leadData.assignedToUserId
    ? ((await buildUserNameMap([String(leadData.assignedToUserId)], { nameOnly: true })).get(String(leadData.assignedToUserId)) ?? null)
    : null;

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
