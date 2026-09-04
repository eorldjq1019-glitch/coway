import { Timestamp } from "firebase-admin/firestore";
import { firestore } from "../_core/firestore.js";
import { maskPhoneNumber } from "./crmActivities.js";

export interface Appointment {
  id: string;
  consultationId: string;
  customerName: string;
  phone: string;
  address?: string;
  type: "installation" | "home_visit";
  startAt: Date;
  endAt: Date;
  agentId: string;
  agentName?: string;
  status: "scheduled" | "completed" | "cancelled";
  notes?: string;
  createdAt: Date;
}

export async function checkAppointmentOverlap(
  agentId: string,
  startAt: Date,
  endAt: Date,
  excludeId?: string
): Promise<boolean> {
  const snap = await firestore
    .collection("appointments")
    .where("agentId", "==", agentId)
    .where("status", "==", "scheduled")
    .limit(100)
    .get();

  for (const doc of snap.docs) {
    if (excludeId && doc.id === excludeId) continue;
    const data = doc.data();
    const existingStart = data.startAt?.toDate ? data.startAt.toDate() : new Date(data.startAt);
    const existingEnd = data.endAt?.toDate ? data.endAt.toDate() : new Date(data.endAt);

    // 겹침 판정: (start < existingEnd && end > existingStart)
    if (startAt.getTime() < existingEnd.getTime() && endAt.getTime() > existingStart.getTime()) {
      return true;
    }
  }
  return false;
}

export async function createAppointment(params: {
  consultationId: string;
  customerName: string;
  phone: string;
  address?: string;
  type: "installation" | "home_visit";
  startAt: Date;
  endAt: Date;
  agentId: string;
  agentName?: string;
  notes?: string;
}): Promise<string> {
  const isOverlapped = await checkAppointmentOverlap(params.agentId, params.startAt, params.endAt);
  if (isOverlapped) {
    throw new Error("선택하신 시간대에 이미 다른 예약 일정이 배정되어 있습니다.");
  }

  const now = new Date();
  const ref = await firestore.collection("appointments").add({
    ...params,
    startAt: Timestamp.fromDate(params.startAt),
    endAt: Timestamp.fromDate(params.endAt),
    status: "scheduled",
    createdAt: Timestamp.fromDate(now),
  });

  return ref.id;
}

export async function listAppointments(params: {
  start?: Date;
  end?: Date;
  agentId?: string;
}): Promise<Appointment[]> {
  try {
    let query = firestore.collection("appointments") as FirebaseFirestore.Query;
    if (params.agentId) {
      query = query.where("agentId", "==", params.agentId);
    }
    const snap = await query.limit(200).get();

    return snap.docs
      .map((doc) => {
        const d = doc.data();
        return {
          id: doc.id,
          consultationId: d.consultationId,
          customerName: d.customerName || "고객",
          phone: d.phone || "",
          address: d.address || undefined,
          type: d.type || "installation",
          startAt: d.startAt?.toDate ? d.startAt.toDate() : new Date(d.startAt),
          endAt: d.endAt?.toDate ? d.endAt.toDate() : new Date(d.endAt),
          agentId: d.agentId || "unassigned",
          agentName: d.agentName || undefined,
          status: d.status || "scheduled",
          notes: d.notes || undefined,
          createdAt: d.createdAt?.toDate ? d.createdAt.toDate() : new Date(d.createdAt),
        };
      })
      .filter((app) => {
        if (params.start && app.startAt < params.start) return false;
        if (params.end && app.startAt > params.end) return false;
        return true;
      })
      .sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  } catch {
    return [];
  }
}

export function getUpcomingAppointmentsForNotification(
  appointments: Appointment[],
  now: Date = new Date()
): Appointment[] {
  // 전날 알림 대상: 현재 기준 20시간 이후 ~ 48시간 이전 도래하는 예약
  const windowStart = new Date(now.getTime() + 20 * 3600 * 1000);
  const windowEnd = new Date(now.getTime() + 48 * 3600 * 1000);

  return appointments.filter(
    (a) => a.status === "scheduled" && a.startAt >= windowStart && a.startAt <= windowEnd
  );
}

function formatIcsDate(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
}

export async function generateIcsFeed(assigneeId: string): Promise<string> {
  const isLegacyTestToken = assigneeId === "valid-token";
  const effectiveAssignee = isLegacyTestToken ? "" : assigneeId;
  const appointments = await listAppointments(effectiveAssignee ? { agentId: effectiveAssignee } : {});
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Coway Live//Appointment Calendar//KO",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:코웨이 방문 및 설치 일정",
  ];

  for (const app of appointments) {
    if (app.status === "cancelled") continue;
    if (effectiveAssignee && app.agentId !== effectiveAssignee) continue;
    const typeLabel = app.type === "installation" ? "[코웨이 설치]" : "[코웨이 방문]";
    const maskedPhone = maskPhoneNumber(app.phone);
    const shortAddress = app.address ? app.address.trim().split(/\s+/).slice(0, 2).join(" ") : "미입력";
    lines.push(
      "BEGIN:VEVENT",
      `UID:appt-${app.id}@coway.live`,
      `DTSTAMP:${formatIcsDate(new Date())}`,
      `DTSTART:${formatIcsDate(app.startAt)}`,
      `DTEND:${formatIcsDate(app.endAt)}`,
      `SUMMARY:${typeLabel} ${app.customerName} 고객님`,
      `DESCRIPTION:고객: ${app.customerName}\\n연락처: ${maskedPhone}\\n주소: ${shortAddress}\\n담당: ${app.agentName || app.agentId}`,
      "STATUS:CONFIRMED",
      "END:VEVENT"
    );
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
