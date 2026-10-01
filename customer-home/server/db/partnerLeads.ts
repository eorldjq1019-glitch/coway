import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { fromFirestoreDoc, type LeadPriority, type LeadStatus, type Consultation } from "./partnerTypes.js";
import { CONSULTATIONS, consultationDoc } from "./collections.js";
import { decryptLeadField } from "./leadCrypto.js";
import { presentMessageJob } from "./messageJobPresenter.js";

export * from "./partnerTypes.js";
export * from "./partnerSurveys.js";

export async function listStaffUsers() {
  const snap = await firestore.collection("users").where("role", "in", ["agent", "manager"]).get();
  const list = snap.docs.map((d) => {
    const data = d.data() ?? {};
    return {
      id: d.id,
      openId: typeof data.openId === "string" ? data.openId : d.id,
      name: typeof data.name === "string" ? data.name : "",
      email: typeof data.email === "string" ? data.email : null,
      role: (data.role ?? "agent") as "agent" | "manager",
    };
  });
  return list.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
}

async function processLeadDocs(docs: FirebaseFirestore.DocumentSnapshot[]) {
  const leads = docs.map((d) => fromFirestoreDoc<Record<string, unknown>>(d));
  const userIds = Array.from(new Set(leads.map((l) => l.assignedToUserId).filter((v): v is string | number => v !== null && v !== undefined && v !== ""))).map(String);
  const userNameMap = new Map<string, string>();
  if (userIds.length > 0) {
    const refs = userIds.map((uid) => firestore.collection("users").doc(uid));
    const userSnaps = await firestore.getAll(...refs);
    for (const us of userSnaps) {
      if (us.exists) {
        const data = us.data();
        const displayName = (data?.name as string) || (data?.email as string) || us.id;
        userNameMap.set(us.id, displayName);
        if (typeof data?.openId === "string") userNameMap.set(data.openId, displayName);
      }
    }
  }
  const phoneCounts = new Map<string, number>();
  for (const lead of leads) {
    const rawPhone = typeof lead.phone === "string" ? lead.phone : "";
    const phone = rawPhone ? decryptLeadField(rawPhone, false) : "";
    if (phone) phoneCounts.set(phone, (phoneCounts.get(phone) ?? 0) + 1);
  }
  return leads.map((lead) => {
    const rawPhone = typeof lead.phone === "string" ? lead.phone : "";
    const phone = rawPhone ? decryptLeadField(rawPhone, false) : "";
    const rawName = typeof lead.name === "string" ? lead.name : "";
    const name = rawName ? decryptLeadField(rawName, false) : "";
    const assignedId = lead.assignedToUserId ? String(lead.assignedToUserId) : null;
    return {
      id: String(lead.id ?? ""), name, phone, status: (lead.status as LeadStatus) ?? "new",
      priority: (lead.priority as LeadPriority) ?? "normal", resultType: (lead.resultType as string | null) ?? null,
      preferredTime: (lead.preferredTime as string) ?? "", preferredTimeSlot: (lead.preferredTimeSlot as string | null) ?? null,
      preferredContactMethod: (lead.preferredContactMethod as string) ?? "전화", preferredDays: (lead.preferredDays as string | null) ?? null,
      assignedToUserId: assignedId, assigneeName: assignedId ? (userNameMap.get(assignedId) ?? null) : null,
      partnerApprovalStatus: (lead.partnerApprovalStatus as "pending" | "approved" | "rejected") ?? "pending",
      issuedReferralCode: (lead.issuedReferralCode as string | null) ?? null, referralCode: (lead.referralCode as string | null) ?? null,
      source: (lead.source as string | null) ?? null, leadStage: (lead.leadStage as string | null) ?? null,
      utmSource: (lead.utmSource as string | null) ?? null, utmMedium: (lead.utmMedium as string | null) ?? null,
      utmCampaign: (lead.utmCampaign as string | null) ?? null, nextFollowUpAt: (lead.nextFollowUpAt as Date | null) ?? null,
      noResponseCount: typeof lead.noResponseCount === "number" ? lead.noResponseCount : 0, createdAt: (lead.createdAt as Date) ?? new Date(),
      duplicateCount: phone ? (phoneCounts.get(phone) ?? 1) : 1,
      portalLinkSentAt: lead.portalLinkSentAt ? (lead.portalLinkSentAt instanceof Date ? lead.portalLinkSentAt.toISOString() : String(lead.portalLinkSentAt)) : null,
    };
  });
}

export async function listOperationsLeads(limit = 250, branchIds?: string[]) {
  if (branchIds !== undefined) {
    if (branchIds.length === 0) return [];
    const chunks: string[][] = [];
    for (let i = 0; i < branchIds.length; i += 10) chunks.push(branchIds.slice(i, i + 10));
    const snaps = await Promise.all(
      chunks.map((chunk) => firestore.collection(CONSULTATIONS).where("branchId", "in", chunk).orderBy("createdAt", "desc").limit(limit).get())
    );
    const docMap = new Map<string, FirebaseFirestore.DocumentSnapshot>();
    for (const s of snaps) {
      for (const d of s.docs) docMap.set(d.id, d);
    }
    const allDocs = Array.from(docMap.values());
    allDocs.sort((a, b) => {
      const aT = (a.data() as any)?.createdAt?.toMillis?.() ?? (a.data() as any)?.createdAt?.getTime?.() ?? 0;
      const bT = (b.data() as any)?.createdAt?.toMillis?.() ?? (b.data() as any)?.createdAt?.getTime?.() ?? 0;
      return bT - aT;
    });
    return processLeadDocs(allDocs.slice(0, limit));
  }
  const snap = await firestore.collection(CONSULTATIONS).orderBy("createdAt", "desc").limit(limit).get();
  return processLeadDocs(snap.docs);
}

export const listPartnerLeads = listOperationsLeads;

export async function getOperationsLead(id: string | number) {
  const leadId = String(id);
  const leadSnap = await consultationDoc(leadId).get();
  if (!leadSnap.exists) return null;
  const lead = fromFirestoreDoc<Consultation>(leadSnap);

  const [notesSnap, eventsSnap, jobsSnap] = await Promise.all([
    firestore.collection("consultationNotes").where("consultationId", "==", leadId).get(),
    firestore.collection("consultationEvents").where("consultationId", "==", leadId).get(),
    firestore.collection("messageJobs").where("consultationId", "==", leadId).get(),
  ]);

  const rawNotes = notesSnap.docs.map((d) =>
    fromFirestoreDoc<{ id: string; body: string; createdAt: Date; authorUserId?: string | number }>(d)
  );
  rawNotes.sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));

  const authorIds = Array.from(
    new Set(rawNotes.map((n) => n.authorUserId).filter((v): v is string | number => v !== null && v !== undefined && v !== ""))
  ).map(String);

  const authorMap = new Map<string, string>();
  if (authorIds.length > 0) {
    const refs = authorIds.map((uid) => firestore.collection("users").doc(uid));
    const userSnaps = await firestore.getAll(...refs);
    for (const us of userSnaps) {
      if (us.exists) {
        const data = us.data();
        const displayName = (data?.name as string) || (data?.email as string) || us.id;
        authorMap.set(us.id, displayName);
        if (typeof data?.openId === "string") authorMap.set(data.openId, displayName);
      }
    }
  }

  const notes = rawNotes.map((n) => ({
    id: n.id,
    body: n.body,
    createdAt: n.createdAt,
    authorName: n.authorUserId ? (authorMap.get(String(n.authorUserId)) ?? null) : null,
  }));

  const events = eventsSnap.docs
    .map((d) =>
      fromFirestoreDoc<{ id: string; consultationId: string; actorUserId?: string | null; eventType: string; detail?: string | null; createdAt: Date }>(d)
    )
    .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));

  const jobs = jobsSnap.docs
    .map((d) =>
      fromFirestoreDoc<{ id: string; consultationId: string; templateKey: string; channel: string; recipient: string; body: string; status: string; createdAt: Date }>(d)
    )
    .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0))
    .map(presentMessageJob);

  return { lead, notes, events, jobs };
}

export async function updateOperationsLead(
  input: { id: string | number; status?: LeadStatus; priority?: LeadPriority; resultType?: string | null; assignedToUserId?: string | number | null; nextFollowUpAt?: Date | null; preferredDays?: string | null },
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
    await consultationDoc(leadId).update(update);
  }
  await firestore.collection("consultationEvents").add({
    consultationId: leadId,
    actorUserId: String(actorUserId),
    eventType: "lead_updated",
    detail: JSON.stringify(update),
    createdAt: Timestamp.fromDate(new Date()),
  });
  return getOperationsLead(leadId);
}

export async function addOperationsNote(consultationId: string | number, authorUserId: string | number, body: string): Promise<void> {
  const leadId = String(consultationId);
  const authorId = String(authorUserId);
  const now = Timestamp.fromDate(new Date());
  await firestore.collection("consultationNotes").add({ consultationId: leadId, authorUserId: authorId, body, createdAt: now });
  await firestore.collection("consultationEvents").add({ consultationId: leadId, actorUserId: authorId, eventType: "note_added", detail: body.slice(0, 140), createdAt: now });
}

export async function markPortalLinkSent(consultationId: string | number, sent = true) {
  const leadId = String(consultationId);
  const portalLinkSentAt = sent ? new Date() : null;
  await consultationDoc(leadId).set({ portalLinkSentAt: portalLinkSentAt ? Timestamp.fromDate(portalLinkSentAt) : null }, { merge: true });
  return { success: true, portalLinkSentAt: portalLinkSentAt ? portalLinkSentAt.toISOString() : null };
}
