import { Timestamp } from "firebase-admin/firestore";
import { createHash } from "node:crypto";
import { ENV } from "../_core/env.js";
import { firestore } from "../_core/firestore.js";
import { USERS, CONSULTATIONS, CONSULTATION_EVENTS, TRACKING_EVENTS, SITE_SETTINGS, OPERATOR_NOTIFICATIONS } from "../../shared/collections.js";
const AGENT_ATTENDANCES = "agentAttendances";
import { createConsultationCore } from "../../shared/consultationCore.js";
import { privacyConsentSections, PRIVACY_CONSENT_VERSION } from "../../shared/privacyConsent.js";
import { encryptLeadField, decryptLeadField } from "./leadCrypto.js";
import { hashLeadToken } from "../../shared/tokenHash.js";
import { tryComputePhoneHash } from "../../shared/phoneHash.js";
import { pickAssigneeIds, getYmdKst } from "./assignPool.js";
import { lookupUserName } from "./userNameLookup.js";
import { PORTAL_TTL_MS } from "./operationsSurveys.js";
import { resolvePartnerReapply } from "./leadReapply.js";
import { resolveSoleOrgUnitId } from "./soleOrgUnit.js";

export type UserRole = "pending" | "rejected" | "agent" | "manager" | "president" | "developer" | "super_admin";
export type User = { id: string; openId: string; name?: string | null; email?: string | null; loginMethod?: string | null; role: UserRole; createdAt: Date; updatedAt: Date; lastSignedIn: Date; };
export type InsertUser = { id?: string; openId: string; name?: string | null; email?: string | null; loginMethod?: string | null; role?: UserRole; createdAt?: Date; updatedAt?: Date; lastSignedIn?: Date; };

export type Consultation = {
  id: string; name: string; phone: string; preferredTime: string; preferredTimeSlot?: string | null; preferredContactMethod: "전화" | "문자 메시지" | "카카오톡"; completionToken?: string | null; customerToken?: string | null; status: "new" | "contacted" | "qualified" | "closed" | "archived"; priority: "low" | "normal" | "high" | "urgent"; partnerApprovalStatus?: "pending" | "approved" | "rejected"; issuedReferralCode?: string | null; source?: string; leadStage?: string; resultType?: string | null; preferredDays?: string | null; assignedToUserId?: string | null; lastContactedAt?: Date | null; nextFollowUpAt?: Date | null; noResponseCount: number; referralCode?: string | null; utmSource?: string | null; utmMedium?: string | null; utmCampaign?: string | null; utmContent?: string | null; consentAgreedAt: Date; createdAt: Date; marketingConsentAt?: Date | null; nightConsentAt?: Date | null; consentVersion?: string | null; consentTextHash?: string | null; idempotencyKey?: string | null;
};

export * from "./referrals.js";
export { getAnalytics } from "./analytics.js";
export type TrackingEventType = "page_view" | "cta_click" | "form_started" | "form_submitted" | "kakao_click" | "referral_visit";
export type TrackingEvent = { id: string; eventType: TrackingEventType; path: string; visitorId: string; referralCode?: string | null; utmSource?: string | null; utmMedium?: string | null; utmCampaign?: string | null; createdAt: Date; };

export function toFirestoreDoc<T extends Record<string, unknown>>(data: T): Record<string, unknown> {
  const doc: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(data)) { if (val !== undefined) doc[key] = val instanceof Date ? Timestamp.fromDate(val) : val; }
  return doc;
}
export function fromFirestoreDoc<T>(doc: FirebaseFirestore.DocumentSnapshot): T {
  const data = doc.data() ?? {};
  const convert = (val: unknown): unknown => {
    if (!val) return val;
    if (val instanceof Timestamp || typeof (val as any)?.toDate === "function") return (val as any).toDate();
    if (Array.isArray(val)) return val.map(convert);
    if (val instanceof Date) return val;
    if (typeof val === "object") {
      const entries = Object.entries(val as Record<string, unknown>);
      if (entries.length === 0) return val;
      const res: Record<string, unknown> = {};
      for (const [k, v] of entries) res[k] = convert(v);
      return res;
    }
    return val;
  };
  return { id: doc.id, ...(convert(data) as Record<string, unknown>) } as T;
}
export async function getUserByOpenId(openId: string): Promise<User | undefined> {
  const snapshot = await firestore.collection(USERS).where("openId", "==", openId).limit(1).get();
  return snapshot.docs[0] ? fromFirestoreDoc<User>(snapshot.docs[0]) : undefined;
}
export async function upsertUser(user: InsertUser): Promise<User> {
  const existing = await getUserByOpenId(user.openId);
  const now = new Date();
  if (existing) {
    await firestore.collection(USERS).doc(existing.id).set(toFirestoreDoc({ name: user.name ?? existing.name, email: user.email ?? existing.email, role: user.role ?? existing.role, updatedAt: now, lastSignedIn: now }), { merge: true });
    return { ...existing, name: user.name ?? existing.name, email: user.email ?? existing.email, role: user.role ?? existing.role, updatedAt: now, lastSignedIn: now };
  }
  const role: UserRole = user.role ?? (ENV.ownerOpenId && user.openId === ENV.ownerOpenId ? "super_admin" : "agent");
  const docRef = await firestore.collection(USERS).add(toFirestoreDoc({ openId: user.openId, name: user.name ?? null, email: user.email ?? null, loginMethod: user.loginMethod ?? null, role, createdAt: now, updatedAt: now, lastSignedIn: now }));
  return { id: docRef.id, openId: user.openId, name: user.name ?? null, email: user.email ?? null, loginMethod: user.loginMethod ?? null, role, createdAt: now, updatedAt: now, lastSignedIn: now };
}

export async function getUserById(id: string | number): Promise<User | undefined> {
  const doc = await firestore.collection(USERS).doc(String(id)).get();
  return doc.exists ? fromFirestoreDoc<User>(doc) : undefined;
}
export async function getUserByEmail(email: string): Promise<User | undefined> {
  const snapshot = await firestore.collection(USERS).where("email", "==", email).limit(1).get();
  return snapshot.docs[0] ? fromFirestoreDoc<User>(snapshot.docs[0]) : undefined;
}
export function getRoundRobinAssignee<T extends string | number>(staffIds: T[], activeLeadCount: number): T | null {
  if (!staffIds.length) return null;
  return staffIds[activeLeadCount % staffIds.length] ?? null;
}

export async function getConsultationByIdempotencyKey(key: string): Promise<Consultation | undefined> {
  const doc = await firestore.collection(CONSULTATIONS).doc(key).get();
  let consultation: Consultation | undefined;
  if (doc.exists) {
    consultation = fromFirestoreDoc<Consultation>(doc);
  } else {
    const snap = await firestore.collection(CONSULTATIONS).where("idempotencyKey", "==", key).limit(1).get();
    consultation = snap.docs[0] ? fromFirestoreDoc<Consultation>(snap.docs[0]) : undefined;
  }
  if (!consultation) return undefined;
  return { ...consultation, name: decryptLeadField(consultation.name), phone: decryptLeadField(consultation.phone) };
}

export async function createConsultation(input: {
  name: string; phone: string; preferredTime: string; preferredTimeSlot?: string | null; preferredContactMethod: "전화" | "문자 메시지" | "카카오톡";
  preferredDays?: string | null; referralCode?: string | null; utmSource?: string | null; utmMedium?: string | null; utmCampaign?: string | null; utmContent?: string | null;
  idempotencyKey: string; marketingConsent?: boolean; nightConsent?: boolean; website?: string | null; kind?: "rental";
  consentVersion?: string | null; branchId?: string | null; referralCodeRaw?: string | null; referralCodeInvalid?: boolean; planJson?: any; contactPreference?: any;
}) {
  let consentVersion: string | null = null;
  if (input.consentVersion) {
    if (input.consentVersion === PRIVACY_CONSENT_VERSION) consentVersion = input.consentVersion;
    else console.warn(`[createConsultation] consentVersion mismatch: received "${input.consentVersion}", expected "${PRIVACY_CONSENT_VERSION}"`);
  }
  const consentTextHash = createHash("sha256").update(JSON.stringify(privacyConsentSections)).digest("hex");
  const now = new Date();
  const openToken = (v: unknown) => (typeof v !== "string" ? "" : (!v.startsWith("enc:v1:") ? v : (decryptLeadField(v) === v ? (() => { throw new Error("Decryption failed"); })() : decryptLeadField(v))));
  const runCore = (assignedToUserId: string | null, pHash: string | null, branchId: string | null = input.branchId ?? null) => createConsultationCore({
    ...input, branchId, name: encryptLeadField(input.name), phone: encryptLeadField(input.phone), phoneHash: pHash,
    consentVersion, consentTextHash, source: input.kind === "rental" ? "home_tour" : "partner_application", leadStage: "new", assignedToUserId,
  }, { firestore, sealToken: encryptLeadField, openToken });

  const toResult = (r: Awaited<ReturnType<typeof runCore>>, a: string | null) => ({ ...r, createdAt: r.createdAt ?? now, assignedToUserId: r.assignedToUserId ?? a, name: input.name, phone: input.phone });
  if ((await firestore.collection(CONSULTATIONS).doc(input.idempotencyKey).get()).exists) return toResult(await runCore(null, null), null);

  const phoneHash = tryComputePhoneHash(input.phone);
  const reapply = input.kind === "rental" ? { leadId: null, branchId: null } : await resolvePartnerReapply(firestore, { idempotencyKey: input.idempotencyKey, phoneHash, referralCode: input.referralCode ?? null, now });
  if (reapply.leadId) {
    return { id: reapply.leadId, isExisting: true, reapplied: true, branchId: reapply.branchId, createdAt: now };
  }

  const branchId = input.branchId ?? (await resolveSoleOrgUnitId());

  const todayKst = getYmdKst();
  let onDutyIds: string[] = [];
  try {
    const attSnap = await firestore.collection(AGENT_ATTENDANCES).where("date", "==", todayKst).get();
    onDutyIds = (attSnap?.docs || []).filter((d) => ["on_duty", "remote"].includes(d.data()?.workStatus ?? d.data()?.status)).map((d) => d.data()?.openId || d.id?.replace(`_${todayKst}`, "")).filter(Boolean);
  } catch (err) { console.warn("[createConsultation] attendance lookup failed:", err); }
  const staffSnap = await firestore.collection(USERS).where("role", "in", ["agent", "manager", "president", "developer"]).get();
  const staffIds = pickAssigneeIds(staffSnap.docs, input.branchId, { onDutyIds, todayKst });
  const leadCountSnap = await firestore.collection(CONSULTATIONS).where("status", "in", ["new", "contacted", "qualified"]).count().get();
  const assignedToUserId = getRoundRobinAssignee(staffIds, leadCountSnap.data().count);

  const coreResult = await runCore(assignedToUserId ?? null, phoneHash, branchId);
  const id = coreResult.id;
  const createdAt = coreResult.createdAt ?? now;

  if (!(coreResult as any).isExisting) {
    await firestore.collection(CONSULTATION_EVENTS).add(toFirestoreDoc({ consultationId: id, eventType: "submitted", detail: "상담 신청이 접수되었습니다.", createdAt }));
    if (assignedToUserId) {
      await firestore.collection(CONSULTATION_EVENTS).add(toFirestoreDoc({ consultationId: id, actorUserId: assignedToUserId, eventType: "auto_assigned", detail: "활성 상담원·팀장 순환 배정", createdAt }));
    }
  }

  return {
    ...coreResult, id, createdAt, completionToken: coreResult.completionToken, customerToken: coreResult.customerToken,
    assignedToUserId: coreResult.assignedToUserId ?? assignedToUserId ?? null, name: input.name, phone: input.phone, branchId,
  };
}

export async function createOperatorNotification(input: {
  targetRoles?: string[]; targetRole?: string; type?: string; title: string;
  message?: string; body?: string | null; actionUrl?: string | null; consultationId?: string | null;
}): Promise<string> {
  const targetRoles = input.targetRoles ?? (input.targetRole ? [input.targetRole] : ["agent", "manager", "president", "super_admin"]);
  const now = new Date();
  const docRef = await firestore.collection(OPERATOR_NOTIFICATIONS).add(toFirestoreDoc({
    type: input.type ?? "lead_new", title: input.title, message: input.message ?? input.body ?? input.title,
    recipientId: null, targetRoles, branchId: null, readBy: [], consultationId: input.consultationId ?? null,
    actionUrl: input.actionUrl ?? null, createdAt: now, updatedAt: now,
  }));
  return docRef.id;
}

export async function getConsultationCompletion(completionToken: string) {
  if (!completionToken) return null;
  const hash = hashLeadToken(completionToken);
  const snap = await firestore.collection(CONSULTATIONS).where("completionTokenHash", "==", hash).limit(1).get();
  const doc = snap.docs[0];
  if (!doc) return null;
  const lead = fromFirestoreDoc<Consultation>(doc);
  const rawCreated = (lead as any).createdAt ?? (doc.data() as any)?.createdAt;
  if (!rawCreated) return null;
  const created = rawCreated instanceof Date ? rawCreated.getTime() : typeof rawCreated?.toDate === "function" ? rawCreated.toDate().getTime() : typeof rawCreated === "number" || typeof rawCreated === "string" ? new Date(rawCreated).getTime() : typeof rawCreated?._seconds === "number" ? rawCreated._seconds * 1000 : NaN;
  if (isNaN(created) || created + PORTAL_TTL_MS < Date.now()) return null;
  const assigneeName = await lookupUserName(lead.assignedToUserId);
  return { preferredTime: lead.preferredTime, preferredTimeSlot: lead.preferredTimeSlot ?? null, preferredContactMethod: lead.preferredContactMethod, assigneeName };
}
export async function recordTrackingEvent(input: { eventType: TrackingEventType; path: string; visitorId: string; referralCode?: string; utmSource?: string; utmMedium?: string; utmCampaign?: string; }): Promise<void> {
  await firestore.collection(TRACKING_EVENTS).add(toFirestoreDoc({ eventType: input.eventType, path: input.path, visitorId: input.visitorId, referralCode: input.referralCode ?? null, utmSource: input.utmSource ?? null, utmMedium: input.utmMedium ?? null, utmCampaign: input.utmCampaign ?? null, createdAt: new Date() }));
}
export async function listConsultations(limit = 100): Promise<Consultation[]> {
  const snap = await firestore.collection(CONSULTATIONS).orderBy("createdAt", "desc").limit(limit).get();
  return snap.docs.map((doc) => { const item = fromFirestoreDoc<Consultation>(doc); return { ...item, name: decryptLeadField(item.name), phone: decryptLeadField(item.phone) }; });
}
export async function updateConsultationStatus(id: string | number, status: "new" | "contacted" | "qualified" | "closed" | "archived"): Promise<void> {
  await firestore.collection(CONSULTATIONS).doc(String(id)).update({ status });
}
export async function getSetting(settingKey: string): Promise<string> {
  const doc = await firestore.collection(SITE_SETTINGS).doc(settingKey).get();
  if (doc.exists) return (doc.data()?.settingValue as string | undefined) ?? "";
  const snap = await firestore.collection(SITE_SETTINGS).where("settingKey", "==", settingKey).limit(1).get();
  return (snap.docs[0]?.data()?.settingValue as string | undefined) ?? "";
}
export async function upsertSetting(settingKey: string, settingValue: string): Promise<void> {
  await firestore.collection(SITE_SETTINGS).doc(settingKey).set({ settingKey, settingValue, updatedAt: Timestamp.fromDate(new Date()) }, { merge: true });
}
