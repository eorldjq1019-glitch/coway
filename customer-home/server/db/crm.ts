import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
export type ConsultationLeadStage = "new" | "qualified" | "consulting" | "quote_sent" | "installation_review" | "won" | "lost" | "on_hold";
export type ConsultationStatus = "new" | "contacted" | "scheduled" | "completed" | "cancelled";
export type ConsultationPriority = "low" | "normal" | "high" | "urgent";
export type PreferredChannel = "kakao" | "sms" | "email" | "phone";

export type ConsultationRequest = {
  id: string; name: string; phone: string; email?: string | null; preferredAt: Date; timezone: string;
  planJson: { productIds: string[]; monthlyTotal: number; term?: string; budget?: string };
  sourceToken?: string | null; portalToken?: string | null; portalExpiresAt?: Date | null; portalLastAccessAt?: Date | null;
  consentAt: Date; status: ConsultationStatus; leadStage: ConsultationLeadStage; priority: ConsultationPriority;
  assigneeId?: string | null; assigneeName?: string | null; nextActionAt?: Date | null; slaDueAt?: Date | null;
  lastContactedAt?: Date | null; preferredChannel: PreferredChannel; marketingConsentAt?: Date | null;
  origin: string; contractReadiness: "not_ready" | "consultation" | "quote_ready" | "future_contract";
  operatorNote?: string | null; createdAt: Date; updatedAt: Date;
};
export type InsertConsultationRequest = Partial<Omit<ConsultationRequest, "id">> & {
  name: string; phone: string; preferredAt: Date; planJson: ConsultationRequest["planJson"]; consentAt: Date;
};
export type ConsultationActivity = {
  id: string; consultationId: string;
  type: "created" | "assigned" | "stage_changed" | "contact_attempt" | "note" | "quote" | "reminder" | "installation_review" | "consent" | "contract_ready";
  channel: "internal" | PreferredChannel; actorId?: string | null; body?: string | null;
  metadataJson?: Record<string, unknown> | null; dueAt?: Date | null; completedAt?: Date | null; createdAt: Date;
};
export type InsertConsultationActivity = Omit<ConsultationActivity, "id" | "consultationId" | "createdAt"> & { consultationId: string | number; createdAt?: Date };
export type CustomerNotificationJob = {
  id: string; consultationId: string; channel: "kakao" | "sms" | "email"; templateKey: string;
  payloadJson: Record<string, unknown>; status: "draft" | "scheduled" | "queued" | "sent" | "failed" | "cancelled";
  scheduledAt?: Date | null; sentAt?: Date | null; failureReason?: string | null; createdBy: string; createdAt: Date;
};
export type InsertCustomerNotificationJob = Omit<CustomerNotificationJob, "id" | "consultationId" | "createdAt"> & { consultationId: string | number; createdAt?: Date };
export type InstallationAssessment = {
  id: string; consultationId: string; regionCode?: string | null; serviceable: number; firstAvailableAt?: Date | null;
  status: "pending" | "reviewing" | "approved" | "needs_visit" | "not_serviceable"; checklistJson: Record<string, unknown>;
  sitePhotoKeys?: string[] | null; reviewedBy?: string | null; reviewedAt?: Date | null; createdAt: Date; updatedAt: Date;
};
export type InsertInstallationAssessment = Omit<InstallationAssessment, "id" | "consultationId" | "createdAt" | "updatedAt"> & { consultationId: string | number; createdAt?: Date; updatedAt?: Date };
export type ConsultationQuote = {
  id: string; consultationId: string; versionNo: number; status: "draft" | "sent" | "accepted" | "expired" | "superseded";
  quoteJson: Record<string, unknown>; monthlyTotal: number; expiresAt?: Date | null; pdfKey?: string | null;
  createdBy: string; createdAt: Date; sentAt?: Date | null;
};
export type InsertConsultationQuote = Omit<ConsultationQuote, "id" | "consultationId" | "createdAt"> & { consultationId: string | number; createdAt?: Date };
export type PrivacyRequest = {
  id: string; consultationId?: string | null; requestType: "access" | "delete" | "anonymize" | "marketing_opt_out";
  status: "received" | "verifying" | "completed" | "rejected"; requesterEmail?: string | null; requesterPhone?: string | null;
  dueAt: Date; resolvedBy?: string | null; resolvedAt?: Date | null; createdAt: Date;
};
export type InsertPrivacyRequest = Omit<PrivacyRequest, "id" | "createdAt" | "status"> & { status?: PrivacyRequest["status"]; consultationId?: string | number | null; createdAt?: Date };
export type ConsultationQualityReview = {
  id: string; consultationId: string; reviewerId: string; score: number; checklistJson: Record<string, unknown>;
  coachingNote?: string | null; createdAt: Date;
};
export type InsertConsultationQualityReview = Omit<ConsultationQualityReview, "id" | "consultationId" | "createdAt"> & { consultationId: string | number; createdAt?: Date };

function toFirestoreDoc(obj: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val === undefined) continue;
    if (val instanceof Date) result[key] = Timestamp.fromDate(val);
    else if (val !== null && typeof val === "object" && !Array.isArray(val) && !(val instanceof Timestamp)) {
      result[key] = toFirestoreDoc(val as Record<string, unknown>);
    } else result[key] = val;
  }
  return result;
}

function fromFirestoreDoc<T>(doc: FirebaseFirestore.DocumentSnapshot): T {
  const data = doc.data() ?? {};
  const convert = (val: unknown): unknown => {
    if (!val) return val;
    if (val instanceof Timestamp || typeof (val as { toDate?: unknown }).toDate === "function") return (val as Timestamp).toDate();
    if (Array.isArray(val)) return val.map(convert);
    if (typeof val === "object") {
      const res: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) res[k] = convert(v);
      return res;
    }
    return val;
  };
  return { id: doc.id, ...(convert(data) as Record<string, unknown>) } as T;
}

export async function createConsultationRequest(input: InsertConsultationRequest): Promise<string> {
  const docRef = await firestore.collection("consultationRequests").add(toFirestoreDoc({
    ...input, createdAt: input.createdAt ?? new Date(), updatedAt: input.updatedAt ?? new Date(),
  }));
  return docRef.id;
}
export async function getConsultationRequestByPortalToken(portalToken: string): Promise<ConsultationRequest | null> {
  const snap = await firestore.collection("consultationRequests").where("portalToken", "==", portalToken).where("portalExpiresAt", ">", Timestamp.fromDate(new Date())).limit(1).get();
  return snap.empty ? null : fromFirestoreDoc<ConsultationRequest>(snap.docs[0]);
}
export async function touchConsultationPortal(id: string | number): Promise<void> {
  await firestore.collection("consultationRequests").doc(String(id)).update({ portalLastAccessAt: Timestamp.fromDate(new Date()), updatedAt: Timestamp.fromDate(new Date()) });
}
const PRIORITY_WEIGHT: Record<ConsultationPriority, number> = { urgent: 3, high: 2, normal: 1, low: 0 };

export async function listConsultationRequests(filters: { stage?: string; assigneeId?: string; overdueOnly?: boolean } = {}): Promise<ConsultationRequest[]> {
  let query: FirebaseFirestore.Query = firestore.collection("consultationRequests");
  if (filters.stage) query = query.where("leadStage", "==", filters.stage);
  if (filters.assigneeId) query = query.where("assigneeId", "==", filters.assigneeId);
  if (filters.overdueOnly) query = query.where("slaDueAt", "<=", Timestamp.fromDate(new Date()));
  // Firestore orderBy sorts strings lexicographically, which does not match the
  // urgent > high > normal > low priority semantics — sort by weight in memory instead.
  const snap = await query.orderBy("createdAt", "desc").limit(300).get();
  return snap.docs
    .map((d) => fromFirestoreDoc<ConsultationRequest>(d))
    .sort((a, b) => PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority]);
}
export async function updateConsultationRequest(id: string | number, patch: Partial<InsertConsultationRequest>): Promise<void> {
  await firestore.collection("consultationRequests").doc(String(id)).update(toFirestoreDoc({ ...patch, updatedAt: new Date() }));
}
export async function updateConsultationLeadStage(input: {
  id: string | number; status?: ConsultationStatus; leadStage: ConsultationLeadStage; actorId: string; note?: string;
}): Promise<void> {
  const docId = String(input.id);
  const updateFields: Record<string, unknown> = { leadStage: input.leadStage, updatedAt: Timestamp.fromDate(new Date()) };
  if (input.status) updateFields.status = input.status;
  if (input.note) updateFields.operatorNote = input.note;
  await firestore.collection("consultationRequests").doc(docId).update(updateFields);
  await firestore.collection("consultationActivities").add(toFirestoreDoc({
    consultationId: docId, type: "stage_changed", channel: "internal", actorId: input.actorId,
    body: `상태가 [${input.leadStage}] 단계로 변경되었습니다.${input.note ? ` (메모: ${input.note})` : ""}`,
    createdAt: new Date(),
  }));
}
export async function createConsultationActivity(input: InsertConsultationActivity): Promise<void> {
  await firestore.collection("consultationActivities").add(toFirestoreDoc({ ...input, consultationId: String(input.consultationId), createdAt: input.createdAt ?? new Date() }));
}
export async function listConsultationActivities(consultationId: string | number): Promise<ConsultationActivity[]> {
  const snap = await firestore.collection("consultationActivities").where("consultationId", "==", String(consultationId)).orderBy("createdAt", "desc").limit(200).get();
  return snap.docs.map((d) => fromFirestoreDoc<ConsultationActivity>(d));
}
export async function createCustomerNotificationJob(input: InsertCustomerNotificationJob): Promise<string> {
  const docRef = await firestore.collection("customerNotificationJobs").add(toFirestoreDoc({ ...input, consultationId: String(input.consultationId), createdAt: input.createdAt ?? new Date() }));
  return docRef.id;
}
export async function listCustomerNotificationJobs(consultationId?: string | number): Promise<CustomerNotificationJob[]> {
  let query: FirebaseFirestore.Query = firestore.collection("customerNotificationJobs");
  if (consultationId !== undefined) query = query.where("consultationId", "==", String(consultationId));
  const snap = await query.orderBy("createdAt", "desc").limit(300).get();
  return snap.docs.map((d) => fromFirestoreDoc<CustomerNotificationJob>(d));
}
export async function updateCustomerNotificationJob(id: string | number, patch: Partial<InsertCustomerNotificationJob>): Promise<void> {
  const updateData = toFirestoreDoc(patch);
  if (patch.consultationId !== undefined) updateData.consultationId = String(patch.consultationId);
  await firestore.collection("customerNotificationJobs").doc(String(id)).update(updateData);
}
export async function createInstallationAssessment(input: InsertInstallationAssessment): Promise<string> {
  const docRef = await firestore.collection("installationAssessments").add(toFirestoreDoc({ ...input, consultationId: String(input.consultationId), createdAt: input.createdAt ?? new Date(), updatedAt: input.updatedAt ?? new Date() }));
  return docRef.id;
}
export async function listInstallationAssessments(consultationId?: string | number): Promise<InstallationAssessment[]> {
  let query: FirebaseFirestore.Query = firestore.collection("installationAssessments");
  if (consultationId !== undefined) query = query.where("consultationId", "==", String(consultationId));
  const snap = await query.orderBy("createdAt", "desc").limit(300).get();
  return snap.docs.map((d) => fromFirestoreDoc<InstallationAssessment>(d));
}
export async function updateInstallationAssessment(id: string | number, patch: Partial<InsertInstallationAssessment>): Promise<void> {
  const updateData = toFirestoreDoc({ ...patch, updatedAt: new Date() });
  if (patch.consultationId !== undefined) updateData.consultationId = String(patch.consultationId);
  await firestore.collection("installationAssessments").doc(String(id)).update(updateData);
}
export async function createConsultationQuote(input: InsertConsultationQuote): Promise<string> {
  const docRef = await firestore.collection("consultationQuotes").add(toFirestoreDoc({ ...input, consultationId: String(input.consultationId), createdAt: input.createdAt ?? new Date() }));
  return docRef.id;
}
export async function listConsultationQuotes(consultationId?: string | number): Promise<ConsultationQuote[]> {
  let query: FirebaseFirestore.Query = firestore.collection("consultationQuotes");
  if (consultationId !== undefined) query = query.where("consultationId", "==", String(consultationId));
  const snap = await query.orderBy("createdAt", "desc").limit(300).get();
  return snap.docs.map((d) => fromFirestoreDoc<ConsultationQuote>(d));
}
export async function updateConsultationQuote(id: string | number, patch: Partial<InsertConsultationQuote>): Promise<void> {
  const updateData = toFirestoreDoc(patch);
  if (patch.consultationId !== undefined) updateData.consultationId = String(patch.consultationId);
  await firestore.collection("consultationQuotes").doc(String(id)).update(updateData);
}
export async function createPrivacyRequest(input: InsertPrivacyRequest): Promise<string> {
  const docRef = await firestore.collection("privacyRequests").add(toFirestoreDoc({
    status: "received",
    ...input,
    consultationId: input.consultationId ? String(input.consultationId) : null,
    createdAt: input.createdAt ?? new Date(),
  }));
  return docRef.id;
}
export async function listPrivacyRequests(): Promise<PrivacyRequest[]> {
  const snap = await firestore.collection("privacyRequests").orderBy("createdAt", "desc").limit(300).get();
  return snap.docs.map((d) => fromFirestoreDoc<PrivacyRequest>(d));
}
export async function updatePrivacyRequest(id: string | number, patch: Partial<InsertPrivacyRequest>): Promise<void> {
  const updateData = toFirestoreDoc(patch);
  if (patch.consultationId !== undefined) updateData.consultationId = patch.consultationId ? String(patch.consultationId) : null;
  await firestore.collection("privacyRequests").doc(String(id)).update(updateData);
}
export async function listConsultationQualityReviews(consultationId?: string | number): Promise<ConsultationQualityReview[]> {
  let query: FirebaseFirestore.Query = firestore.collection("consultationQualityReviews");
  if (consultationId !== undefined) query = query.where("consultationId", "==", String(consultationId));
  const snap = await query.orderBy("createdAt", "desc").limit(300).get();
  return snap.docs.map((d) => fromFirestoreDoc<ConsultationQualityReview>(d));
}
export async function createConsultationQualityReview(input: InsertConsultationQualityReview): Promise<string> {
  const docRef = await firestore.collection("consultationQualityReviews").add(toFirestoreDoc({ ...input, consultationId: String(input.consultationId), createdAt: input.createdAt ?? new Date() }));
  return docRef.id;
}
