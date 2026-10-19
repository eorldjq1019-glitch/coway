import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { fromFirestoreDoc, type LeadPriority, type LeadStatus, type Consultation } from "./partnerTypes.js";
import { CONSULTATIONS, consultationDoc } from "./collections.js";
import { decryptLeadField } from "./leadCrypto.js";
import { maskPhoneNumber, maskEmail } from "../../shared/pii.js";
import { presentMessageJob } from "./messageJobPresenter.js";
import { buildUserNameMap } from "./userNameLookup.js";
import { isPartnerApplication } from "../leadSourceMatch.js";

export * from "./partnerTypes.js";
export * from "./partnerSurveys.js";

let staffUsersCache: { data: Array<{ id: string; openId: string; name: string; email: string | null; role: "agent" | "manager" | "president" | "developer" }>; cachedAt: number } | null = null;
export function clearStaffUsersCache(): void { staffUsersCache = null; }

// 자동 배정(partners core.ts) 후보와 같은 4개 역할 — 본사·개발자에게 배정된 리드도 드롭다운에서 담당자로 보이게 한다.
export async function listStaffUsers() {
  const now = Date.now();
  if (staffUsersCache && now - staffUsersCache.cachedAt < 60_000) return staffUsersCache.data;
  const q: any = firestore.collection("users").where("role", "in", ["agent", "manager", "president", "developer"]);
  const snap = await (typeof q.limit === "function" ? q.limit(1000) : q).get();
  const list = snap.docs.filter((d: any) => (d.data() ?? {}).systemAccount !== true).map((d: any) => {
    const data = d.data() ?? {};
    return {
      id: d.id,
      openId: typeof data.openId === "string" ? data.openId : d.id,
      name: typeof data.name === "string" ? data.name : "",
      email: typeof data.email === "string" ? data.email : null,
      role: (data.role ?? "agent") as "agent" | "manager" | "president" | "developer",
    };
  });
  const res = list.sort((a: any, b: any) => (a.name || "").localeCompare(b.name || ""));
  staffUsersCache = { data: res, cachedAt: now };
  return res;
}
listStaffUsers.clearCache = clearStaffUsersCache;

async function processLeadDocs(docs: FirebaseFirestore.DocumentSnapshot[]) {
  const leads = docs.map((d) => fromFirestoreDoc<Record<string, unknown>>(d));
  const userIds = Array.from(new Set(leads.map((l) => l.assignedToUserId).filter((v): v is string | number => v !== null && v !== undefined && v !== ""))).map(String);
  const userNameMap = await buildUserNameMap(userIds);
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

function isLeadPartner(d: FirebaseFirestore.DocumentSnapshot): boolean {
  const data = d.data();
  return !data?.isPurged && isPartnerApplication(data);
}

export async function listOperationsLeads(limit = 250, branchIds?: string[]) {
  if (branchIds !== undefined) {
    if (branchIds.length === 0) return [];
    const chunks: string[][] = [];
    for (let i = 0; i < branchIds.length; i += 10) chunks.push(branchIds.slice(i, i + 10));
    const snaps = await Promise.all(chunks.map((c) => firestore.collection(CONSULTATIONS).where("branchId", "in", c).orderBy("createdAt", "desc").limit(limit).get()));
    const docMap = new Map<string, FirebaseFirestore.DocumentSnapshot>();
    for (const s of snaps) for (const d of s.docs) docMap.set(d.id, d);
    const allDocs = Array.from(docMap.values()).sort((a, b) => {
      const aT = (a.data() as any)?.createdAt?.toMillis?.() ?? (a.data() as any)?.createdAt?.getTime?.() ?? 0;
      const bT = (b.data() as any)?.createdAt?.toMillis?.() ?? (b.data() as any)?.createdAt?.getTime?.() ?? 0;
      return bT - aT;
    });
    return processLeadDocs(allDocs.filter(isLeadPartner).slice(0, limit));
  }
  const snap = await firestore.collection(CONSULTATIONS).orderBy("createdAt", "desc").limit(limit).get();
  return processLeadDocs(snap.docs.filter(isLeadPartner));
}

export const listPartnerLeads = listOperationsLeads;

export async function getOperationsLead(id: string | number) {
  const leadId = String(id);
  const leadSnap = await consultationDoc(leadId).get();
  if (!leadSnap.exists) return null;
  const rawLead = fromFirestoreDoc<Consultation>(leadSnap) as Record<string, any>;
  const keysToRemove = new Set([
    "portalToken", "confirmationToken", "completionToken", "customerToken",
    "portalTokenHash", "confirmationTokenHash", "completionTokenHash", "customerTokenHash",
    "newPortalToken", "newPortalTokenHash", "portalUrl"
  ]);
  const lead: Record<string, any> = {};
  for (const [k, v] of Object.entries(rawLead)) {
    if (!keysToRemove.has(k)) lead[k] = v;
  }
  const rawName = typeof lead.name === "string" ? lead.name : (typeof lead.customerName === "string" ? lead.customerName : "");
  const decName = rawName.startsWith("enc:v1:") ? decryptLeadField(rawName, false) : rawName;
  lead.name = (!decName || decName === "[복호화 오류]" || decName.startsWith("enc:v1:")) ? "(복호화 실패)" : decName;

  const rawPhone = typeof lead.phone === "string" ? lead.phone : (typeof lead.customerPhone === "string" ? lead.customerPhone : "");
  if (rawPhone.startsWith("enc:v1:")) {
    const decPhone = decryptLeadField(rawPhone, false);
    lead.phone = (!decPhone || decPhone === "[복호화 오류]" || decPhone.startsWith("enc:v1:")) ? "010-****-****" : maskPhoneNumber(decPhone);
  } else {
    lead.phone = rawPhone ? maskPhoneNumber(rawPhone) : "";
  }

  const rawEmail = typeof lead.email === "string" ? lead.email : "";
  if (rawEmail.startsWith("enc:v1:")) {
    const decEmail = decryptLeadField(rawEmail, false);
    lead.email = (!decEmail || decEmail === "[복호화 오류]" || decEmail.startsWith("enc:v1:")) ? "" : maskEmail(decEmail);
  } else {
    lead.email = rawEmail ? maskEmail(rawEmail) : "";
  }
  for (const [k, v] of Object.entries(lead)) {
    if (typeof v === "string" && v.includes("enc:v1:")) delete lead[k];
  }

  const [notesSnap, eventsSnap, jobsSnap] = await Promise.all([
    firestore.collection("consultationNotes").where("consultationId", "==", leadId).get(),
    firestore.collection("consultationEvents").where("consultationId", "==", leadId).get(),
    firestore.collection("messageJobs").where("consultationId", "==", leadId).get(),
  ]);

  const rawNotes = notesSnap.docs
    .map((d) => fromFirestoreDoc<{ id: string; body: string; createdAt: Date; authorUserId?: string | number }>(d))
    .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  const authorIds = Array.from(new Set(rawNotes.map((n) => n.authorUserId).filter((v): v is string | number => v !== null && v !== undefined && v !== ""))).map(String);
  const authorMap = await buildUserNameMap(authorIds);
  const notes = rawNotes.map((n) => ({ id: n.id, body: n.body, createdAt: n.createdAt, authorName: n.authorUserId ? (authorMap.get(String(n.authorUserId)) ?? null) : null }));
  const events = eventsSnap.docs
    .map((d) => fromFirestoreDoc<{ id: string; consultationId: string; actorUserId?: string | null; eventType: string; detail?: string | null; createdAt: Date }>(d))
    .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  const jobs = jobsSnap.docs
    .map((d) => fromFirestoreDoc<{ id: string; consultationId: string; templateKey: string; channel: string; recipient: string; body: string; status: string; createdAt: Date }>(d))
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
