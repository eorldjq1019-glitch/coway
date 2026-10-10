import { describe, it, expect } from "vitest";
import { buildAppointmentInput } from "./appointmentForm";
import { ADMIN_STATE_TEXT } from "./adminStateText";

describe("buildAppointmentInput", () => {
  const validCtx = {
    consultationId: "c_123",
    customerName: "홍길동",
    phone: "010-1234-5678",
    address: "서울시 강남구",
  };

  it("converts 2026-10-12 14:00 KST + 60m to exact UTC ISO strings", () => {
    const res = buildAppointmentInput(
      {
        date: "2026-10-12",
        startTime: "14:00",
        durationMin: 60,
        type: "installation",
        agentId: "ag_1",
      },
      validCtx
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.input.startAt).toBe("2026-10-12T05:00:00.000Z");
      expect(res.input.endAt).toBe("2026-10-12T06:00:00.000Z");
    }
  });

  it("passes agentName to input if provided", () => {
    const res = buildAppointmentInput(
      {
        date: "2026-10-12",
        startTime: "14:00",
        durationMin: 60,
        type: "home_visit",
        agentId: "ag_1",
        agentName: "김담당",
      },
      validCtx
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.input.agentName).toBe("김담당");
    }
  });

  it("rejects durationMin <= 0 or > 1440", () => {
    const resZero = buildAppointmentInput(
      {
        date: "2026-10-12",
        startTime: "14:00",
        durationMin: 0,
        type: "installation",
        agentId: "ag_1",
      },
      validCtx
    );
    expect(resZero).toEqual({ ok: false, error: ADMIN_STATE_TEXT.invalidDuration });

    const resOver = buildAppointmentInput(
      {
        date: "2026-10-12",
        startTime: "14:00",
        durationMin: 1441,
        type: "installation",
        agentId: "ag_1",
      },
      validCtx
    );
    expect(resOver).toEqual({ ok: false, error: ADMIN_STATE_TEXT.invalidDuration });
  });

  it("rejects invalid date like 2026-13-40", () => {
    const res = buildAppointmentInput(
      {
        date: "2026-13-40",
        startTime: "14:00",
        durationMin: 60,
        type: "installation",
        agentId: "ag_1",
      },
      validCtx
    );
    expect(res).toEqual({ ok: false, error: ADMIN_STATE_TEXT.invalidDateTime });
  });

  it("rejects empty phone or empty customerName or empty consultationId", () => {
    const resNoPhone = buildAppointmentInput(
      {
        date: "2026-10-12",
        startTime: "14:00",
        durationMin: 60,
        type: "installation",
        agentId: "ag_1",
      },
      { ...validCtx, phone: "" }
    );
    expect(resNoPhone).toEqual({ ok: false, error: ADMIN_STATE_TEXT.invalidCustomer });

    const resNoConsultation = buildAppointmentInput(
      {
        date: "2026-10-12",
        startTime: "14:00",
        durationMin: 60,
        type: "installation",
        agentId: "ag_1",
      },
      { ...validCtx, consultationId: "" }
    );
    expect(resNoConsultation).toEqual({ ok: false, error: ADMIN_STATE_TEXT.invalidCustomer });
  });

  it("rejects empty agentId", () => {
    const resNoAgent = buildAppointmentInput(
      {
        date: "2026-10-12",
        startTime: "14:00",
        durationMin: 60,
        type: "installation",
        agentId: "",
      },
      validCtx
    );
    expect(resNoAgent).toEqual({ ok: false, error: ADMIN_STATE_TEXT.invalidAgent });
  });
});
