import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { startOfDayKst } from "../../shared/kst.js";
import { maskPhoneNumber } from "./crmActivities.js";
import { listUsers } from "./admin.users.js";
import { normalizePhoneKr } from "../../shared/phoneNormalize.js";

export interface Appointment {
  id: string; consultationId: string; branchId?: string; customerName: string;
  phone: string; address?: string; type: "installation" | "home_visit";
  startAt: Date; endAt: Date; agentId: string; agentName?: string;
  status: "scheduled" | "completed" | "cancelled"; notes?: string; createdAt: Date;
}

export async function checkAppointmentOverlap(
  agentId: string, startAt: Date, endAt: Date, excludeId?: string
): Promise<boolean> {
  const snap = await firestore.collection("appointments")
    .where("agentId", "==", agentId).where("status", "==", "scheduled").limit(100).get();
  for (const doc of snap.docs) {
    if (excludeId && doc.id === excludeId) continue;
    const data = doc.data();
    const exStart = data.startAt?.toDate ? data.startAt.toDate() : new Date(data.startAt);
    const exEnd = data.endAt?.toDate ? data.endAt.toDate() : new Date(data.endAt);
    if (startAt.getTime() < exEnd.getTime() && endAt.getTime() > exStart.getTime()) return true;
  }
  return false;
}

export async function createAppointment(params: {
  consultationId: string; branchId?: string; customerName: string; phone: string;
  address?: string; type: "installation" | "home_visit"; startAt: Date; endAt: Date;
  agentId: string; agentName?: string; notes?: string; requestId?: string;
}): Promise<string> {
  const now = new Date();
  const phoneNorm = normalizePhoneKr(params.phone);
  const payload: Record<string, any> = {
    ...params,
    phone: phoneNorm || params.phone,
    startAt: Timestamp.fromDate(params.startAt),
    endAt: Timestamp.fromDate(params.endAt),
    status: "scheduled",
    createdAt: Timestamp.fromDate(now),
  };
  if (!params.branchId) delete payload.branchId;
  delete payload.requestId;

  return await firestore.runTransaction(async (tx) => {
    if (params.requestId) {
      const docRef = firestore.collection("appointments").doc(params.requestId);
      const existingSnap = await tx.get(docRef);
      if (existingSnap?.exists) {
        const existing = existingSnap.data();
        const exStart = existing?.startAt?.toDate ? existing.startAt.toDate().getTime() : new Date(existing?.startAt).getTime();
        const exEnd = existing?.endAt?.toDate ? existing.endAt.toDate().getTime() : new Date(existing?.endAt).getTime();
        const exPhone = normalizePhoneKr(existing?.phone);
        const isMatch = existing?.agentId === params.agentId &&
          exStart === params.startAt.getTime() &&
          exEnd === params.endAt.getTime() &&
          exPhone === phoneNorm;
        if (isMatch) return params.requestId;
        throw new Error("CONFLICT: requestId 재시도의 본문 내용(agentId, startAt, endAt, phone)이 기존 예약과 일치하지 않습니다.");
      }
    }

    const q = firestore.collection("appointments")
      .where("agentId", "==", params.agentId).where("status", "==", "scheduled").limit(100);
    const snap = await tx.get(q);
    for (const doc of snap?.docs || []) {
      if (params.requestId && doc.id === params.requestId) continue;
      const d = doc.data();
      const exStart = d.startAt?.toDate ? d.startAt.toDate() : new Date(d.startAt);
      const exEnd = d.endAt?.toDate ? d.endAt.toDate() : new Date(d.endAt);
      if (params.startAt.getTime() < exEnd.getTime() && params.endAt.getTime() > exStart.getTime()) {
        throw new Error("선택하신 시간대에 이미 다른 예약 일정이 배정되어 있습니다.");
      }
    }

    const docRef = params.requestId
      ? firestore.collection("appointments").doc(params.requestId)
      : firestore.collection("appointments").doc();
    tx.set(docRef, payload);
    return docRef.id;
  });
}

export async function listAppointments(params: {
  start?: Date; end?: Date; agentId?: string; branchId?: string; limit?: number;
}): Promise<Appointment[]> {
  const limit = params.limit ?? 500;
  const today = startOfDayKst();
  const from = params.start ?? new Date(today.getTime() - 30 * 86400000);
  const to = params.end ?? new Date(today.getTime() + 91 * 86400000 - 1);
  let docs: FirebaseFirestore.QueryDocumentSnapshot[] = [];
  const agentSet = new Set<string>();

  if (params.branchId) {
    const allUsers = await listUsers();
    const branchUsers = allUsers.filter((u) => u.branchId === params.branchId);
    let agentOpenIds = Array.from(new Set(branchUsers.map((u) => u.openId).filter(Boolean)));
    if (params.agentId) agentOpenIds = agentOpenIds.filter((id) => id === params.agentId);
    if (agentOpenIds.length === 0) return [];
    agentOpenIds.forEach((id) => agentSet.add(id));

    const chunks: string[][] = [];
    for (let i = 0; i < agentOpenIds.length; i += 30) chunks.push(agentOpenIds.slice(i, i + 30));
    const snaps = await Promise.all(
      chunks.map((c) => firestore.collection("appointments").where("agentId", "in", c).where("startAt", ">=", from).where("startAt", "<=", to).orderBy("startAt", "asc").limit(500).get())
    );
    const seen = new Set<string>();
    for (const snap of snaps) {
      for (const d of snap.docs) { if (!seen.has(d.id)) { seen.add(d.id); docs.push(d); } }
    }
  } else {
    let query = firestore.collection("appointments") as FirebaseFirestore.Query;
    if (params.agentId) query = query.where("agentId", "==", params.agentId);
    const snap = await query.limit(200).get();
    docs = snap.docs;
  }

  const items = docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id, consultationId: d.consultationId, branchId: d.branchId || undefined,
      customerName: d.customerName || "고객", phone: d.phone ? maskPhoneNumber(d.phone) : "",
      address: d.address || undefined, type: d.type || "installation",
      startAt: d.startAt?.toDate ? d.startAt.toDate() : new Date(d.startAt),
      endAt: d.endAt?.toDate ? d.endAt.toDate() : new Date(d.endAt),
      agentId: d.agentId || "unassigned", agentName: d.agentName || undefined,
      status: d.status || "scheduled", notes: d.notes || undefined,
      createdAt: d.createdAt?.toDate ? d.createdAt.toDate() : new Date(d.createdAt),
    };
  }).filter((app) => {
    if (params.start && app.startAt < params.start) return false;
    if (params.end && app.startAt > params.end) return false;
    if (params.branchId && (!agentSet.has(app.agentId) || app.startAt < from || app.startAt > to)) return false;
    return true;
  }).sort((a, b) => a.startAt.getTime() - b.startAt.getTime());

  return params.branchId ? items.slice(0, limit) : (params.limit ? items.slice(0, params.limit) : items);
}

export function getUpcomingAppointmentsForNotification(
  appointments: Appointment[], now: Date = new Date()
): Appointment[] {
  const windowStart = new Date(now.getTime() + 20 * 3600 * 1000);
  const windowEnd = new Date(now.getTime() + 48 * 3600 * 1000);
  return appointments.filter((a) => a.status === "scheduled" && a.startAt >= windowStart && a.startAt <= windowEnd);
}

function formatIcsDate(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
}

export async function generateIcsFeed(assigneeId: string): Promise<string> {
  const appointments = await listAppointments(assigneeId ? { agentId: assigneeId } : {});
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Coway Live//Appointment Calendar//KO",
    "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:코웨이 방문 및 설치 일정",
  ];
  for (const app of appointments) {
    if (app.status === "cancelled") continue;
    if (assigneeId && app.agentId !== assigneeId) continue;
    const typeLabel = app.type === "installation" ? "[코웨이 설치]" : "[코웨이 방문]";
    const shortAddress = app.address ? app.address.trim().split(/\s+/).slice(0, 2).join(" ") : "미입력";
    lines.push(
      "BEGIN:VEVENT", `UID:appt-${app.id}@coway.live`, `DTSTAMP:${formatIcsDate(new Date())}`,
      `DTSTART:${formatIcsDate(app.startAt)}`, `DTEND:${formatIcsDate(app.endAt)}`,
      `SUMMARY:${typeLabel} ${app.customerName} 고객님`,
      `DESCRIPTION:고객: ${app.customerName}\\n연락처: ${app.phone}\\n주소: ${shortAddress}\\n담당: ${app.agentName || app.agentId}`,
      "STATUS:CONFIRMED", "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
