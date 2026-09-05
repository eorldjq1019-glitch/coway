import { Timestamp } from "firebase-admin/firestore";
import { randomUUID } from "node:crypto";
import { ENV } from "../_core/env.js";
import { firestore } from "../_core/firestore.js";

import { UserRole } from "../../shared/roles.js";
export type { UserRole };
export type User = { id: string; openId: string; name?: string | null; email?: string | null; loginMethod?: string | null; role: UserRole; createdAt: Date; updatedAt: Date; lastSignedIn: Date; };
export type InsertUser = { id?: string; openId: string; name?: string | null; email?: string | null; loginMethod?: string | null; role?: UserRole; createdAt?: Date; updatedAt?: Date; lastSignedIn?: Date; };

export type Consultation = {
  id: string; name: string; phone: string; preferredTime: string; preferredTimeSlot?: string | null;
  preferredContactMethod: "전화" | "문자 메시지" | "카카오톡"; completionToken?: string | null; customerToken?: string | null;
  status: "new" | "contacted" | "qualified" | "closed" | "archived"; priority: "low" | "normal" | "high" | "urgent";
  partnerApprovalStatus?: "pending" | "approved" | "rejected"; issuedReferralCode?: string | null;
  resultType?: string | null; preferredDays?: string | null; assignedToUserId?: string | null;
  lastContactedAt?: Date | null; nextFollowUpAt?: Date | null; noResponseCount: number; referralCode?: string | null;
  utmSource?: string | null; utmMedium?: string | null; utmCampaign?: string | null; consentAgreedAt: Date; createdAt: Date;
  idempotencyKey?: string | null;
};

export * from "./referrals.js";
export type TrackingEventType = "page_view" | "cta_click" | "form_started" | "form_submitted" | "kakao_click" | "referral_visit";
export type TrackingEvent = { id: string; eventType: TrackingEventType; path: string; visitorId: string; referralCode?: string | null; utmSource?: string | null; utmMedium?: string | null; utmCampaign?: string | null; createdAt: Date; };

export function toFirestoreDoc<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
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

export function fromFirestoreDoc<T>(doc: FirebaseFirestore.DocumentSnapshot): T {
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

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const usersRef = firestore.collection("users");
  const snapshot = await usersRef.where("openId", "==", user.openId).limit(1).get();
  const now = new Date();
  const isOwner = Boolean(ENV.ownerOpenId && user.openId === ENV.ownerOpenId);

  if (!snapshot.empty) {
    const doc = snapshot.docs[0];
    const existing = doc?.data() as { role?: UserRole } | undefined;
    const role: UserRole = isOwner ? "super_admin" : (user.role ?? existing?.role ?? "pending");
    const updateData: Record<string, unknown> = { role, lastSignedIn: Timestamp.fromDate(user.lastSignedIn ?? now), updatedAt: Timestamp.fromDate(now) };
    if (user.name !== undefined) updateData.name = user.name ?? null;
    if (user.email !== undefined) updateData.email = user.email ?? null;
    if (user.loginMethod !== undefined) updateData.loginMethod = user.loginMethod ?? null;
    if (doc?.ref) await doc.ref.update(updateData);
  } else {
    const role: UserRole = isOwner ? "super_admin" : (user.role ?? "pending");
    await usersRef.add(toFirestoreDoc({
      openId: user.openId, name: user.name ?? null, email: user.email ?? null, loginMethod: user.loginMethod ?? null,
      role, createdAt: user.createdAt ?? now, updatedAt: user.updatedAt ?? now, lastSignedIn: user.lastSignedIn ?? now,
    }));
  }
}

export async function getUserByOpenId(openId: string): Promise<User | undefined> {
  const snapshot = await firestore.collection("users").where("openId", "==", openId).limit(1).get();
  const firstDoc = snapshot.docs[0];
  return firstDoc ? fromFirestoreDoc<User>(firstDoc) : undefined;
}

export function getRoundRobinAssignee<T extends string | number>(staffIds: T[], activeLeadCount: number): T | null {
  if (!staffIds.length) return null;
  return staffIds[activeLeadCount % staffIds.length] ?? null;
}

export async function getConsultationByIdempotencyKey(key: string): Promise<Consultation | undefined> {
  const snap = await firestore.collection("consultations").where("idempotencyKey", "==", key).limit(1).get();
  const firstDoc = snap.docs[0];
  return firstDoc ? fromFirestoreDoc<Consultation>(firstDoc) : undefined;
}

export async function createConsultation(input: {
  name: string; phone: string; preferredTime: string; preferredTimeSlot?: string; preferredContactMethod: "전화" | "문자 메시지" | "카카오톡";
  preferredDays?: string; referralCode?: string; utmSource?: string; utmMedium?: string; utmCampaign?: string; idempotencyKey?: string;
}) {
  if (input.idempotencyKey) {
    const existing = await getConsultationByIdempotencyKey(input.idempotencyKey);
    if (existing) return { id: existing.id, createdAt: existing.createdAt, completionToken: existing.completionToken ?? null, customerToken: existing.customerToken ?? null, assignedToUserId: existing.assignedToUserId ?? null };
  }
  const createdAt = new Date();
  const completionToken = randomUUID();
  const customerToken = randomUUID();
  const staffSnap = await firestore.collection("users").where("role", "in", ["agent", "manager", "president", "developer"]).get();
  const staffIds = staffSnap.docs.map((d) => d.id).sort();
  const leadCountSnap = await firestore.collection("consultations").where("status", "in", ["new", "contacted", "qualified"]).count().get();
  const assignedToUserId = getRoundRobinAssignee(staffIds, leadCountSnap.data().count);

  const docRef = await firestore.collection("consultations").add(toFirestoreDoc({
    name: input.name, phone: input.phone, preferredTime: input.preferredTime, preferredTimeSlot: input.preferredTimeSlot ?? null,
    preferredContactMethod: input.preferredContactMethod ?? "전화", preferredDays: input.preferredDays ?? null,
    referralCode: input.referralCode ?? null, utmSource: input.utmSource ?? null, utmMedium: input.utmMedium ?? null, utmCampaign: input.utmCampaign ?? null,
    assignedToUserId: assignedToUserId ?? null, completionToken, customerToken, status: "new", priority: "normal",
    partnerApprovalStatus: "pending", issuedReferralCode: null,
    resultType: null, lastContactedAt: null, nextFollowUpAt: null, noResponseCount: 0, consentAgreedAt: createdAt, createdAt,
    idempotencyKey: input.idempotencyKey ?? null,
  }));
  const id = docRef.id;

  await firestore.collection("consultationEvents").add(toFirestoreDoc({ consultationId: id, eventType: "submitted", detail: "상담 신청이 접수되었습니다.", createdAt }));
  if (assignedToUserId) {
    await firestore.collection("consultationEvents").add(toFirestoreDoc({ consultationId: id, actorUserId: assignedToUserId, eventType: "auto_assigned", detail: "활성 상담원·팀장 순환 배정", createdAt }));
  }
  return { id, createdAt, completionToken, customerToken, assignedToUserId };
}

export async function getConsultationCompletion(completionToken: string) {
  const snap = await firestore.collection("consultations").where("completionToken", "==", completionToken).limit(1).get();
  const doc = snap.docs[0];
  if (!doc) return null;
  const lead = fromFirestoreDoc<Consultation>(doc);
  let assigneeName: string | null = null;
  if (lead.assignedToUserId) {
    const userDoc = await firestore.collection("users").doc(String(lead.assignedToUserId)).get();
    if (userDoc.exists) assigneeName = (userDoc.data()?.name as string | undefined) ?? null;
  }
  return { preferredTime: lead.preferredTime, preferredTimeSlot: lead.preferredTimeSlot ?? null, preferredContactMethod: lead.preferredContactMethod, assigneeName };
}

export async function recordTrackingEvent(input: {
  eventType: TrackingEventType; path: string; visitorId: string; referralCode?: string; utmSource?: string; utmMedium?: string; utmCampaign?: string;
}): Promise<void> {
  await firestore.collection("trackingEvents").add(toFirestoreDoc({
    eventType: input.eventType, path: input.path, visitorId: input.visitorId, referralCode: input.referralCode ?? null,
    utmSource: input.utmSource ?? null, utmMedium: input.utmMedium ?? null, utmCampaign: input.utmCampaign ?? null, createdAt: new Date(),
  }));
}

export async function listConsultations(limit = 100): Promise<Consultation[]> {
  const snap = await firestore.collection("consultations").orderBy("createdAt", "desc").limit(limit).get();
  return snap.docs.map((doc) => fromFirestoreDoc<Consultation>(doc));
}

export async function updateConsultationStatus(id: string | number, status: "new" | "contacted" | "qualified" | "closed" | "archived"): Promise<void> {
  await firestore.collection("consultations").doc(String(id)).update({ status });
}

export async function getSetting(settingKey: string): Promise<string> {
  const doc = await firestore.collection("siteSettings").doc(settingKey).get();
  if (doc.exists) return (doc.data()?.settingValue as string | undefined) ?? "";
  const snap = await firestore.collection("siteSettings").where("settingKey", "==", settingKey).limit(1).get();
  const firstDoc = snap.docs[0];
  return (firstDoc?.data()?.settingValue as string | undefined) ?? "";
}

export async function upsertSetting(settingKey: string, settingValue: string): Promise<void> {
  await firestore.collection("siteSettings").doc(settingKey).set({ settingKey, settingValue, updatedAt: Timestamp.fromDate(new Date()) }, { merge: true });
}

export async function getAnalytics(since: Date) {
  const sinceTs = Timestamp.fromDate(since);
  const [eventsSnap, consultationsSnap] = await Promise.all([
    firestore.collection("trackingEvents").where("createdAt", ">=", sinceTs).get(),
    firestore.collection("consultations").where("createdAt", ">=", sinceTs).get(),
  ]);
  const events = new Map<string, number>();
  for (const doc of eventsSnap.docs) {
    const type = doc.data()?.eventType as string | undefined;
    if (type) events.set(type, (events.get(type) ?? 0) + 1);
  }
  const referralCounts = new Map<string | null, number>();
  for (const doc of consultationsSnap.docs) {
    const code = (doc.data()?.referralCode as string | undefined) ?? null;
    referralCounts.set(code, (referralCounts.get(code) ?? 0) + 1);
  }
  const referralLeads = Array.from(referralCounts.entries())
    .map(([code, count]) => ({ code, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  return {
    visits: events.get("page_view") ?? 0, ctaClicks: events.get("cta_click") ?? 0, formStarts: events.get("form_started") ?? 0,
    submitted: events.get("form_submitted") ?? 0, kakaoClicks: events.get("kakao_click") ?? 0, consultations: consultationsSnap.size, referralLeads,
  };
}
