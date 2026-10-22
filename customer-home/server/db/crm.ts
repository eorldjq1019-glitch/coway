import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { CONSULTATIONS, consultationDoc } from "./collections.js";
import { appendStatusHistory } from "./statusHistory.js";
import { assertTransition } from "../../shared/leadStage.js";
import { contractedAtPatch } from "../../shared/contractedAt.js";
import { encryptLeadField, computePhoneHash, decryptLeadContact } from "./leadCrypto.js";
import { hashLeadToken } from "../../shared/tokenHash.js";
import { normalizePhoneKr } from "../../shared/phoneNormalize.js";
import { isHiddenFromCustomerLeads } from "../leadSourceMatch.js";
import type {
  ConsultationActivity, ConsultationLeadStage, ConsultationPriority, ConsultationQualityReview, ConsultationQuote,
  ConsultationRequest, ConsultationStatus, CustomerNotificationJob, InsertConsultationActivity, InsertConsultationQualityReview,
  InsertConsultationQuote, InsertCustomerNotificationJob, InsertInstallationAssessment, InsertPrivacyRequest,
  InsertConsultationRequest, InstallationAssessment, PrivacyRequest, PreferredChannel
} from "./crmTypes.js";
export * from "./crmTypes.js";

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
  const raw = { id: doc.id, ...(convert(data) as Record<string, unknown>) };
  if (doc.ref?.parent?.id === CONSULTATIONS || doc.ref?.parent?.id === "consultationRequests") {
    return decryptLeadContact(raw, false) as T;
  }
  return raw as T;
}

export async function createConsultationRequest(input: InsertConsultationRequest): Promise<string> {
  const docId = input.idempotencyKey || crypto.randomUUID();
  const docRef = consultationDoc(docId);
  const normPhone = input.phone ? normalizePhoneKr(input.phone) : "";
  const phoneHash = normPhone ? computePhoneHash(normPhone) : undefined;
  await docRef.create(
    toFirestoreDoc({
      ...input,
      name: encryptLeadField(input.name),
      phone: encryptLeadField(input.phone),
      ...(input.email ? { email: encryptLeadField(String(input.email).trim().toLowerCase()) } : {}),
      ...(phoneHash ? { phoneHash } : {}),
      idempotencyKey: docId,
      createdAt: input.createdAt ?? new Date(),
      updatedAt: input.updatedAt ?? new Date(),
    })
  );
  return docId;
}

export async function getConsultationRequestById(id: string): Promise<ConsultationRequest | null> {
  const doc = await consultationDoc(id).get();
  return doc.exists ? fromFirestoreDoc<ConsultationRequest>(doc) : null;
}
export async function getConsultationRequestByPortalToken(portalToken: string): Promise<ConsultationRequest | null> {
  if (!portalToken) return null;
  const hash = hashLeadToken(portalToken);
  const snap = await firestore.collection(CONSULTATIONS).where("portalTokenHash", "==", hash).limit(1).get();
  if (snap.empty) return null;
  const request = fromFirestoreDoc<ConsultationRequest>(snap.docs[0]);
  if (request.portalExpiresAt && request.portalExpiresAt.getTime() <= Date.now()) return null;
  return request;
}
export async function touchConsultationPortal(id: string | number): Promise<void> {
  await consultationDoc(String(id)).update({ portalLastAccessAt: Timestamp.fromDate(new Date()), updatedAt: Timestamp.fromDate(new Date()) });
}
const PRIORITY_WEIGHT: Record<ConsultationPriority, number> = { urgent: 3, high: 2, normal: 1, low: 0 };

export async function listConsultationRequests(filters: { branchId?: string | null; stage?: string; assigneeId?: string; overdueOnly?: boolean } = {}): Promise<ConsultationRequest[]> {
  let query: FirebaseFirestore.Query = firestore.collection(CONSULTATIONS);
  if (filters.branchId && !filters.stage && !filters.overdueOnly) query = query.where("branchId", "==", filters.branchId);
  if (filters.stage) query = query.where("leadStage", "==", filters.stage);
  if (filters.assigneeId) query = query.where("assigneeId", "==", filters.assigneeId);
  if (filters.overdueOnly) query = query.where("slaDueAt", "<=", Timestamp.fromDate(new Date()));
  // Firestore orderBy sorts strings lexicographically, which does not match the
  // urgent > high > normal > low priority semantics — sort by weight in memory instead.
  const snap = await query.orderBy("createdAt", "desc").limit(300).get();
  return snap.docs
    .filter((d) => !isHiddenFromCustomerLeads(d))
    .map((d) => fromFirestoreDoc<ConsultationRequest>(d))
    .sort((a, b) => PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority]);
}
export async function updateConsultationRequest(id: string | number, patch: Partial<InsertConsultationRequest>): Promise<void> {
  await consultationDoc(String(id)).update(toFirestoreDoc({ ...patch, updatedAt: new Date() }));
}
export async function updateConsultationLeadStage(input: {
  id: string | number; status?: ConsultationStatus; leadStage: ConsultationLeadStage; actorId: string; note?: string;
}): Promise<void> {
  const docId = String(input.id);
  const currentSnap = await consultationDoc(docId).get();
  const fromStage = currentSnap.data()?.leadStage || "new";
  assertTransition(fromStage, input.leadStage);
  const curData = currentSnap.data(), nowTs = Timestamp.fromDate(new Date()), updateFields: Record<string, unknown> = { leadStage: input.leadStage, updatedAt: nowTs, ...contractedAtPatch(fromStage, input.leadStage, curData?.contractedAt, nowTs) };
  if (input.status) updateFields.status = input.status;
  if (input.note) updateFields.operatorNote = input.note;
  await consultationDoc(docId).update(updateFields);
  await appendStatusHistory(docId, "stage_transition", input.leadStage, input.actorId, input.note);
  await firestore.collection("consultationActivities").add(toFirestoreDoc({
    consultationId: docId, type: "stage_changed", channel: "internal", actorId: input.actorId,
    body: `상태가 [${input.leadStage}] 단계로 변경되었습니다.${input.note ? ` (메모: ${input.note})` : ""}`, createdAt: new Date(),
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
    status: "received", ...input, consultationId: input.consultationId ? String(input.consultationId) : null, createdAt: input.createdAt ?? new Date(),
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
