import { ADMIN_STATE_TEXT } from "./adminStateText";

export interface AppointmentFormFields {
  date: string;
  startTime: string;
  durationMin: number;
  type: "installation" | "home_visit";
  agentId: string;
  agentName?: string;
  notes?: string;
}

export interface AppointmentFormContext {
  consultationId?: string;
  customerName: string;
  phone: string;
  address?: string;
}

export interface AppointmentCreateInput {
  consultationId: string;
  customerName: string;
  phone: string;
  address?: string;
  type: "installation" | "home_visit";
  startAt: string;
  endAt: string;
  agentId: string;
  agentName?: string;
  notes?: string;
}

export type BuildAppointmentResult =
  | { ok: true; input: AppointmentCreateInput }
  | { ok: false; error: string };

export function buildAppointmentInput(
  form: AppointmentFormFields,
  ctx: AppointmentFormContext
): BuildAppointmentResult {
  if (!ctx.consultationId?.trim() || !ctx.customerName?.trim() || !ctx.phone?.trim()) {
    return { ok: false, error: ADMIN_STATE_TEXT.invalidCustomer };
  }
  if (!form.agentId?.trim()) {
    return { ok: false, error: ADMIN_STATE_TEXT.invalidAgent };
  }
  if (!form.durationMin || form.durationMin <= 0 || form.durationMin > 1440) {
    return { ok: false, error: ADMIN_STATE_TEXT.invalidDuration };
  }

  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  const timeRegex = /^\d{2}:\d{2}$/;
  if (!dateRegex.test(form.date) || !timeRegex.test(form.startTime)) {
    return { ok: false, error: ADMIN_STATE_TEXT.invalidDateTime };
  }

  const kstIsoString = `${form.date}T${form.startTime}:00+09:00`;
  const startMs = Date.parse(kstIsoString);
  if (isNaN(startMs)) {
    return { ok: false, error: ADMIN_STATE_TEXT.invalidDateTime };
  }

  // ISO 날짜 유효성 추가 확인 (예: 2026-13-40)
  const d = new Date(startMs);
  const isoDateOnly = d.toISOString().slice(0, 10);
  // KST 기준 연월일 확인
  const [y, m, day] = form.date.split("-").map(Number);
  const kstDate = new Date(startMs + 9 * 60 * 60 * 1000);
  if (kstDate.getUTCFullYear() !== y || kstDate.getUTCMonth() + 1 !== m || kstDate.getUTCDate() !== day) {
    return { ok: false, error: ADMIN_STATE_TEXT.invalidDateTime };
  }

  const startAt = new Date(startMs).toISOString();
  const endAt = new Date(startMs + form.durationMin * 60 * 1000).toISOString();

  return {
    ok: true,
    input: {
      consultationId: ctx.consultationId.trim(),
      customerName: ctx.customerName.trim(),
      phone: ctx.phone.trim(),
      address: ctx.address?.trim() || undefined,
      type: form.type,
      startAt,
      endAt,
      agentId: form.agentId.trim(),
      agentName: form.agentName?.trim() || undefined,
      notes: form.notes?.trim() || undefined,
    },
  };
}
