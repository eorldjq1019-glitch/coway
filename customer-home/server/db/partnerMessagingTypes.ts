import { Timestamp } from "firebase-admin/firestore";
import type { MessageChannel, MessageJobStatus } from "../partnerSchemas.js";

export type { MessageChannel, MessageJobStatus };

export type MessageTemplate = {
  id: string;
  templateKey: string;
  name: string;
  channel: MessageChannel;
  body: string;
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type MessageJob = {
  id: string;
  consultationId: string;
  templateKey: string;
  channel: MessageChannel;
  recipient: string;
  body: string;
  scheduledAt?: Date | null;
  status: MessageJobStatus;
  attemptCount: number;
  lastError?: string | null;
  sentAt?: Date | null;
  createdAt: Date;
};

export const defaultTemplates = [
  {
    templateKey: "thank_you",
    name: "접수 감사 안내",
    channel: "sms" as const,
    body: "[코웨이 파트너스] {{name}}님, 상담 신청이 접수되었습니다. 희망하신 {{time}}에 안내드리겠습니다.",
  },
  {
    templateKey: "reminder",
    name: "상담 전 리마인드",
    channel: "sms" as const,
    body: "[코웨이 파트너스] {{name}}님, 곧 상담 안내를 드릴 예정입니다. 편안한 시간에 연락을 확인해 주세요.",
  },
  {
    templateKey: "no_response",
    name: "부재중 후속 안내",
    channel: "sms" as const,
    body: "[코웨이 파트너스] {{name}}님께 상담 안내를 드렸습니다. 편하실 때 답장 또는 재신청해 주세요.",
  },
];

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
    if (val instanceof Timestamp || typeof (val as { toDate?: unknown }).toDate === "function") {
      return (val as Timestamp).toDate();
    }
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

export function renderMessageTemplate(
  body: string,
  lead: { name: string; preferredTimeSlot?: string | null; preferredTime: string }
): string {
  return body
    .replaceAll("{{name}}", lead.name)
    .replaceAll("{{time}}", lead.preferredTimeSlot ?? lead.preferredTime);
}

export function getAutomationSchedule(templateKey: string, now: Date): Date {
  const offsets: Record<string, number> = {
    thank_you: 0,
    reminder: 60 * 60 * 1000,
    no_response: 24 * 60 * 60 * 1000,
  };
  return new Date(now.getTime() + (offsets[templateKey] ?? 0));
}
