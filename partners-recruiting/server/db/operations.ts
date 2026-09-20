import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { fromFirestoreDoc, type LeadPriority, type LeadStatus } from "./operationsTypes.js";
import type { Consultation } from "./core.js";
import { USERS, CONSULTATIONS, CONSULTATION_NOTES, CONSULTATION_EVENTS, MESSAGE_JOBS } from "../../shared/collections.js";
import { decryptLeadField } from "./leadCrypto.js";

export * from "./operationsTypes.js";
export * from "./operationsSurveys.js";

export async function listStaffUsers() {
  const snap = await firestore.collection(USERS).where("role", "in", ["agent", "manager", "admin"]).get();
  const list = snap.docs.map((d) => {
    const data = d.data() ?? {};
    return {
      id: d.id,
      name: typeof data.name === "string" ? data.name : "",
      email: typeof data.email === "string" ? data.email : null,
      role: (data.role ?? "agent") as "agent" | "manager" | "admin",
    };
  });
  return list.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
}

export async function listAllUsersForAdmin() {
  const snap = await firestore.collection(USERS).orderBy("lastSignedIn", "desc").get();
  return snap.docs.map((d) => {
    const data = fromFirestoreDoc<{ name?: string | null; email?: string | null; role?: string; lastSignedIn?: Date }>(d);
    return {
      id: d.id,
      name: data.name ?? null,
      email: data.email ?? null,
      role: (data.role ?? "user") as "user" | "agent" | "manager" | "admin",
      lastSignedIn: data.lastSignedIn ?? null,
    };
  });
}

export async function setUserRole(userId: string | number, role: "user" | "agent" | "manager" | "admin") {
  await firestore.collection(USERS).doc(String(userId)).update({
    role,
    updatedAt: Timestamp.fromDate(new Date()),
  });
}

export async function listOperationsLeads(limit = 250) {
  const snap = await firestore.collection(CONSULTATIONS).orderBy("createdAt", "desc").limit(limit).get();
  const leads = snap.docs.map((d) => fromFirestoreDoc<Record<string, unknown>>(d));

  const userIds = Array.from(new Set(leads.map((l) => l.assignedToUserId).filter((v): v is string | number => v !== null && v !== undefined && v !== ""))).map(String);
  const userNameMap = new Map<string, string>();
  if (userIds.length > 0) {
    const userSnaps = await Promise.all(userIds.map((uid) => firestore.collection(USERS).doc(uid).get()));
    for (const us of userSnaps) {
      if (us.exists) userNameMap.set(us.id, (us.data()?.name as string) ?? "");
    }
  }

  const phoneCounts = new Map<string, number>();
  for (const lead of leads) {
    const rawPhone = typeof lead.phone === "string" ? lead.phone : "";
    const phone = decryptLeadField(rawPhone);
    if (phone) phoneCounts.set(phone, (phoneCounts.get(phone) ?? 0) + 1);
  }

  return leads.map((lead) => {
    const rawPhone = typeof lead.phone === "string" ? lead.phone : "";
    const phone = decryptLeadField(rawPhone);
    const rawName = typeof lead.name === "string" ? lead.name : "";
    const name = decryptLeadField(rawName);
    const assignedId = lead.assignedToUserId ? String(lead.assignedToUserId) : null;
    return {
      id: String(lead.id ?? ""),
      name,
      phone,
      status: (lead.status as LeadStatus) ?? "new",
      priority: (lead.priority as LeadPriority) ?? "normal",
      resultType: (lead.resultType as string | null) ?? null,
      preferredTime: (lead.preferredTime as string) ?? "",
      preferredTimeSlot: (lead.preferredTimeSlot as string | null) ?? null,
      preferredContactMethod: (lead.preferredContactMethod as string) ?? "전화",
      preferredDays: (lead.preferredDays as string | null) ?? null,
      assignedToUserId: assignedId,
      assigneeName: assignedId ? (userNameMap.get(assignedId) ?? null) : null,
      partnerApprovalStatus: (lead.partnerApprovalStatus as "pending" | "approved" | "rejected") ?? "pending",
      issuedReferralCode: (lead.issuedReferralCode as string | null) ?? null,
      referralCode: (lead.referralCode as string | null) ?? null,
      utmSource: (lead.utmSource as string | null) ?? null,
      utmMedium: (lead.utmMedium as string | null) ?? null,
      utmCampaign: (lead.utmCampaign as string | null) ?? null,
      nextFollowUpAt: (lead.nextFollowUpAt as Date | null) ?? null,
      noResponseCount: typeof lead.noResponseCount === "number" ? lead.noResponseCount : 0,
      createdAt: (lead.createdAt as Date) ?? new Date(),
      duplicateCount: phone ? (phoneCounts.get(phone) ?? 1) : 1,
    };
  });
}

export async function getOperationsLead(id: string | number) {
  const leadId = String(id);
  const leadSnap = await firestore.collection(CONSULTATIONS).doc(leadId).get();
  if (!leadSnap.exists) return null;
  const rawLead = fromFirestoreDoc<Consultation>(leadSnap);
  const lead: Consultation = {
    ...rawLead,
    name: decryptLeadField(rawLead.name),
    phone: decryptLeadField(rawLead.phone),
  };

  const [notesSnap, eventsSnap, jobsSnap] = await Promise.all([
    firestore.collection(CONSULTATION_NOTES).where("consultationId", "==", leadId).get(),
    firestore.collection(CONSULTATION_EVENTS).where("consultationId", "==", leadId).get(),
    firestore.collection(MESSAGE_JOBS).where("consultationId", "==", leadId).get(),
  ]);

  const rawNotes = notesSnap.docs.map((d) => fromFirestoreDoc<{ id: string; body: string; createdAt: Date; authorUserId?: string | number }>(d));
  rawNotes.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));

  const authorIds = Array.from(new Set(rawNotes.map((n) => n.authorUserId).filter((v): v is string | number => v !== null && v !== undefined && v !== ""))).map(String);
  const authorMap = new Map<string, string>();
  if (authorIds.length > 0) {
    const userSnaps = await Promise.all(authorIds.map((uid) => firestore.collection(USERS).doc(uid).get()));
    for (const us of userSnaps) {
      if (us.exists) authorMap.set(us.id, (us.data()?.name as string) ?? "");
    }
  }

  const notes = rawNotes.map((n) => ({
    id: n.id,
    body: n.body,
    createdAt: n.createdAt,
    authorName: n.authorUserId ? (authorMap.get(String(n.authorUserId)) ?? null) : null,
  }));

  const events = eventsSnap.docs
    .map((d) => fromFirestoreDoc<{ id: string; consultationId: string; actorUserId?: string | null; eventType: string; detail?: string | null; createdAt: Date }>(d))
    .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));

  const jobs = jobsSnap.docs
    .map((d) => fromFirestoreDoc<{ id: string; consultationId: string; templateKey: string; channel: string; recipient: string; body: string; status: string; createdAt: Date }>(d))
    .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));

  return { lead, notes, events, jobs };
}

export async function updateOperationsLead(
  input: {
    id: string | number;
    status?: LeadStatus;
    priority?: LeadPriority;
    resultType?: string | null;
    assignedToUserId?: string | number | null;
    nextFollowUpAt?: Date | null;
    preferredDays?: string | null;
  },
  actorUserId: string | number
) {
  const leadId = String(input.id);
  const update: Record<string, unknown> = {};
  if (input.status) update.status = input.status;
  if (input.priority) update.priority = input.priority;
  if (input.resultType !== undefined) update.resultType = input.resultType;
  if (input.assignedToUserId !== undefined) update.assignedToUserId = input.assignedToUserId ? String(input.assignedToUserId) : null;
  if (input.nextFollowUpAt !== undefined) update.nextFollowUpAt = input.nextFollowUpAt ? Timestamp.fromDate(input.nextFollowUpAt) : null;
  if (input.preferredDays !== undefined) update.preferredDays = input.preferredDays;

  if (Object.keys(update).length > 0) {
    update.updatedAt = Timestamp.fromDate(new Date());
    await firestore.collection(CONSULTATIONS).doc(leadId).update(update);
  }

  await firestore.collection(CONSULTATION_EVENTS).add({
    consultationId: leadId,
    actorUserId: String(actorUserId),
    eventType: "lead_updated",
    detail: JSON.stringify(update),
    createdAt: Timestamp.fromDate(new Date()),
  });

  return getOperationsLead(leadId);
}

export async function addOperationsNote(consultationId: string | number, authorUserId: string | number, body: string) {
  const leadId = String(consultationId);
  const authorId = String(authorUserId);
  const now = Timestamp.fromDate(new Date());
  await firestore.collection(CONSULTATION_NOTES).add({ consultationId: leadId, authorUserId: authorId, body, createdAt: now });
  await firestore.collection(CONSULTATION_EVENTS).add({ consultationId: leadId, actorUserId: authorId, eventType: "note_added", detail: body.slice(0, 140), createdAt: now });
}
