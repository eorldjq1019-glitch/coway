import { escapeIcsText } from "./icsEscape.js";
import { Timestamp } from "firebase-admin/firestore";
import { createHash } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { startOfDayKst } from "../../shared/kst.js";
import { maskPhoneNumber } from "./crmActivities.js";
import { listUsers } from "./admin.users.js";
import { normalizePhoneKr } from "../../shared/phoneNormalize.js";
import { encryptAppointmentPii, decryptAppointmentPii } from "./appointmentCrypto.js";
import { decryptLeadField } from "./leadCrypto.js";

export interface Appointment {
  id: string; consultationId: string; branchId?: string; customerName: string;
  phone: string; address?: string; type: "installation" | "home_visit";
  startAt: Date; endAt: Date; agentId: string; agentName?: string;
  status: "scheduled" | "completed" | "cancelled"; notes?: string; createdAt: Date;
}
export const MAX_APPOINTMENT_MS = 24 * 60 * 60 * 1000;
const toDateSafe = (v: any): Date => (v?.toDate ? v.toDate() : new Date(v));

const computeBodyHash = (agentId: string, startAt: Date, endAt: Date, phoneNorm: string): string =>
  createHash("sha256").update(`${agentId}|${startAt.toISOString()}|${endAt.toISOString()}|${phoneNorm}`).digest("hex");

export async function checkAppointmentOverlap(
  agentId: string, startAt: Date, endAt: Date, excludeId?: string
): Promise<boolean> {
  const snap = await firestore.collection("appointments")
    .where("agentId", "==", agentId)
    .where("status", "==", "scheduled")
    .where("endAt", ">", Timestamp.fromDate(startAt))
    .limit(500)
    .get(); if (snap.size >= 500) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "예약 겹침 검사 상한(500)에 도달했습니다. 관리자에게 문의해 주세요." });
  for (const doc of snap.docs) {
    if (excludeId && doc.id === excludeId) continue;
    const data = doc.data();
    const exStart = toDateSafe(data.startAt), exEnd = toDateSafe(data.endAt);
    if (startAt.getTime() < exEnd.getTime() && endAt.getTime() > exStart.getTime()) return true;
  }
  return false;
}

export async function createAppointment(params: {
  consultationId: string; branchId?: string; customerName: string; phone: string;
  address?: string; type: "installation" | "home_visit"; startAt: Date; endAt: Date;
  agentId: string; agentName?: string; notes?: string; requestId?: string;
}): Promise<string> {
  const span = params.endAt.getTime() - params.startAt.getTime(); if (!(span > 0) || span > MAX_APPOINTMENT_MS) throw new TRPCError({ code: "BAD_REQUEST", message: "예약 종료가 시작보다 뒤여야 하고 24시간을 넘을 수 없습니다." });
  const now = new Date();
  const phoneNorm = normalizePhoneKr(params.phone) || params.phone;
  const bodyHash = computeBodyHash(params.agentId, params.startAt, params.endAt, phoneNorm);

  const payload: Record<string, any> = {
    ...params,
    phone: phoneNorm,
    bodyHash,
    startAt: Timestamp.fromDate(params.startAt),
    endAt: Timestamp.fromDate(params.endAt),
    status: "scheduled",
    createdAt: Timestamp.fromDate(now),
  };
  if (!params.branchId) delete payload.branchId;
  delete payload.requestId;

  const col = firestore.collection("appointments");

  return await firestore.runTransaction(async (tx) => {
    // 1. 겹침 판정: endAt > params.startAt 범위 (limit 500)
    const overlapQ = col
      .where("agentId", "==", params.agentId)
      .where("status", "==", "scheduled")
      .where("endAt", ">", Timestamp.fromDate(params.startAt))
      .limit(500);
    const snap = await tx.get(overlapQ); if (snap.size >= 500) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "예약 겹침 검사 상한(500)에 도달했습니다. 관리자에게 문의해 주세요." });

    for (const doc of snap.docs) {
      const excludeId = params.requestId;
      if (excludeId && doc.id === excludeId) continue;
      const d = doc.data();
      const exStart = toDateSafe(d.startAt), exEnd = toDateSafe(d.endAt);
      if (params.startAt.getTime() < exEnd.getTime() && params.endAt.getTime() > exStart.getTime()) {
        throw new TRPCError({ code: "CONFLICT", message: "선택하신 시간대에 이미 다른 예약 일정이 배정되어 있습니다." });
      }
    }

    // 2. requestId 멱등성 처리 (결정적 ID)
    const docRef = params.requestId ? col.doc(params.requestId) : col.doc();

    const cur = await tx.get(docRef);
    if (cur.exists) {
      const existing = cur.data();
      const existingPhone = existing?.phone ? decryptLeadField(existing.phone, false) : "";
      const match = existing?.bodyHash
        ? existing.bodyHash === bodyHash
        : (existing?.agentId && existing?.startAt && existing?.endAt && existingPhone
            ? computeBodyHash(existing.agentId, toDateSafe(existing.startAt), toDateSafe(existing.endAt), normalizePhoneKr(existingPhone) || existingPhone) === bodyHash
            : false);
      if (match) return docRef.id;
      throw new TRPCError({ code: "CONFLICT", message: "CONFLICT: requestId 재시도의 본문 내용(agentId, startAt, endAt, phone)이 기존 예약과 일치하지 않습니다." });
    }

    tx.create(docRef, encryptAppointmentPii(payload));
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
    const snap = await query.where("startAt", ">=", from).where("startAt", "<=", to).orderBy("startAt", "asc").limit(500).get();
    docs = snap.docs;
  }

  const items = docs.map((doc) => {
    const d = doc.data();
    const p = decryptAppointmentPii(d);
    return {
      id: doc.id, consultationId: d.consultationId, branchId: d.branchId || undefined,
      customerName: p.customerName || "고객", phone: p.phone ? maskPhoneNumber(p.phone) : "",
      address: p.address || undefined, type: d.type || "installation",
      startAt: d.startAt?.toDate ? d.startAt.toDate() : new Date(d.startAt),
      endAt: d.endAt?.toDate ? d.endAt.toDate() : new Date(d.endAt),
      agentId: d.agentId || "unassigned", agentName: d.agentName || undefined,
      status: d.status || "scheduled", notes: p.notes || undefined,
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
      `SUMMARY:${typeLabel} ${escapeIcsText(app.customerName)} 고객님`,
      `DESCRIPTION:고객: ${escapeIcsText(app.customerName)}\\n연락처: ${app.phone}\\n주소: ${escapeIcsText(shortAddress)}\\n담당: ${escapeIcsText(app.agentName || app.agentId)}`,
      "STATUS:CONFIRMED", "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
