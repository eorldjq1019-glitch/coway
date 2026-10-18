import crypto from "node:crypto";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { handleAgentConsultationPost } from "../routers/agentIntake.js";
import { sendAgentConfirmSms } from "./agentConfirmSms.js";
import { createNotification } from "../db/notifications.js";
import { captureServerError } from "../_core/monitoring.js";

const mockNotifications: any[] = [];
let mockExistingLead: any = null;
let mockDuplicate = false;
let mockSmsResult: any = { status: "held", reason: "provider_not_ready" };
let mockSmsThrow = false;
let mockNotifThrow = false;

vi.mock("./agentConfirmSms.js", () => ({
  sendAgentConfirmSms: vi.fn().mockImplementation(async () => {
    if (mockSmsThrow) throw new Error("SMS_CRITICAL_FAIL");
    return mockSmsResult;
  }),
}));

vi.mock("../db/notifications.js", () => ({
  createNotification: vi.fn().mockImplementation(async (params: any) => {
    if (mockNotifThrow) throw new Error("NOTIF_FAIL");
    mockNotifications.push(params);
    return `notif-${mockNotifications.length}`;
  }),
}));

vi.mock("../_core/monitoring.js", () => ({
  captureServerError: vi.fn(),
}));

vi.mock("../db.js", () => ({
  getConsultationRequestById: vi.fn().mockImplementation(async () => mockExistingLead),
  createConsultationRequest: vi.fn().mockResolvedValue("consultation-mock-123"),
  createConsultationActivity: vi.fn().mockResolvedValue("act-123"),
  autoAssignLead: vi.fn().mockResolvedValue({ assignedTo: "agent-1" }),
  queueLeadAutomations: vi.fn().mockResolvedValue(undefined),
  listUsers: vi.fn().mockResolvedValue([]),
  createOperatorNotification: vi.fn().mockResolvedValue("notif-1"),
  recordReferralUsage: vi.fn().mockResolvedValue(undefined),
  validateReferralCode: vi.fn().mockResolvedValue({ valid: false }),
}));

vi.mock("../db/autoAssign.js", () => ({
  autoAssignLead: vi.fn().mockResolvedValue({ assignedTo: "agent-1" }),
  checkDuplicateLead: vi.fn().mockImplementation(async () => ({ isDuplicate: mockDuplicate, docId: "stolen-lead-id" })),
  createConsultationAtomic: vi.fn().mockImplementation(async (input: any) => {
    if (mockDuplicate) return { id: "stolen-lead-id", isDuplicate: true };
    return {
      id: input?.idempotencyKey || "lead-notify-001",
      isDuplicate: false,
      confirmationToken: "token-abc-123",
    };
  }),
}));

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn().mockReturnValue({
      doc: vi.fn().mockReturnValue({
        get: vi.fn().mockResolvedValue({ exists: false }),
        set: vi.fn().mockResolvedValue(undefined),
        update: vi.fn().mockResolvedValue(undefined),
      }),
      where: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      get: vi.fn().mockResolvedValue({ empty: true, docs: [] }),
      add: vi.fn().mockResolvedValue({ id: "audit-123" }),
    }),
  },
}));

vi.mock("../db/rateGuard.js", () => ({
  rateGuard: {
    hashPhoneNumber: (p: string) => `hash_${p.replace(/\D/g, "")}`,
    checkRateGuardLimit: vi.fn().mockResolvedValue({ allowed: true }),
    checkPhoneRateGuard: vi.fn().mockResolvedValue({ allowed: true }),
  },
}));

function mockReq(body: any, ip: string = "127.0.0.1") {
  const req: any = { body, ip, headers: {} };
  let statusCode = 200, jsonResult: any = null;
  const res: any = {
    status: (c: number) => { statusCode = c; return res; },
    json: (d: any) => { jsonResult = d; return res; },
  };
  return { req, res, getStatus: () => statusCode, getJson: () => jsonResult };
}

describe("Agent Intake Notification & SMS Status (AGT1c)", () => {
  const makePayload = () => ({
    name: "홍길동",
    phone: "010-1234-5678",
    productInterest: ["아이콘 정수기2"],
    housingType: "아파트",
    preferredTime: "오후 2시",
    consentAsserted: true,
    agent: { name: "CowayAgent", version: "1.0.0", contact: "agent@coway.test" },
    idempotencyKey: crypto.randomUUID(),
  });

  beforeEach(() => {
    mockNotifications.length = 0;
    mockExistingLead = null;
    mockDuplicate = false;
    mockSmsResult = { status: "held", reason: "provider_not_ready" };
    mockSmsThrow = false;
    mockNotifThrow = false;
    vi.clearAllMocks();
  });

  it("1. 새 접수 시 발송됨 상태의 알림이 정확히 1회 생성된다", async () => {
    mockSmsResult = { status: "sent", messageId: "msg-123" };
    const payload = makePayload();
    const { req, res, getStatus } = mockReq(payload);
    await handleAgentConsultationPost(req, res);

    expect(getStatus()).toBe(200);
    expect(mockNotifications).toHaveLength(1);
    const notif = mockNotifications[0];
    expect(notif.type).toBe("system");
    expect(notif.title).toBe("AI 에이전트 상담 접수 — 고객 확인 대기");
    expect(notif.message).toBe("홍** 고객 · 확인 문자 발송됨");
    expect(notif.targetRoles).toEqual(["president", "super_admin"]);
    expect(notif.consultationId).toBe(payload.idempotencyKey);
  });

  it("2. 문자 공급자 미연결(provider_not_ready) 시 보류(문자 업체 미연결) 문구로 알림 생성", async () => {
    mockSmsResult = { status: "held", reason: "provider_not_ready" };
    const payload = makePayload();
    const { req, res } = mockReq(payload);
    await handleAgentConsultationPost(req, res);

    expect(mockNotifications).toHaveLength(1);
    expect(mockNotifications[0].message).toBe("홍** 고객 · 확인 문자 보류(문자 업체 미연결)");
  });

  it("3. 한도 초과(phone_limit / site_budget / surge) 시 보류(한도) 문구로 알림 생성", async () => {
    for (const reason of ["phone_limit", "site_budget", "surge", "surge_locked"]) {
      mockNotifications.length = 0;
      mockSmsResult = { status: "held", reason };
      const payload = makePayload();
      const { req, res } = mockReq(payload);
      await handleAgentConsultationPost(req, res);

      expect(mockNotifications).toHaveLength(1);
      expect(mockNotifications[0].message).toBe("홍** 고객 · 확인 문자 보류(한도)");
    }
  });

  it("4. 문자 발송 실패(failed) 또는 sendAgentConfirmSms 예외 발생 시 실패 문구로 1회 알림", async () => {
    mockSmsResult = { status: "failed", reason: "provider_error" };
    const r1 = mockReq(makePayload());
    await handleAgentConsultationPost(r1.req, r1.res);
    expect(mockNotifications).toHaveLength(1);
    expect(mockNotifications[0].message).toBe("홍** 고객 · 확인 문자 실패");

    mockNotifications.length = 0;
    mockSmsThrow = true;
    const r2 = mockReq(makePayload());
    await handleAgentConsultationPost(r2.req, r2.res);
    expect(mockNotifications).toHaveLength(1);
    expect(mockNotifications[0].message).toBe("홍** 고객 · 확인 문자 실패");
    expect(captureServerError).toHaveBeenCalled();
  });

  it("5. 멱등 재요청 시 알림 0회 생성", async () => {
    const payload = makePayload();
    mockExistingLead = { id: payload.idempotencyKey, status: "pending_confirmation" };
    const { req, res, getStatus } = mockReq(payload);
    await handleAgentConsultationPost(req, res);

    expect(getStatus()).toBe(200);
    expect(mockNotifications).toHaveLength(0);
  });

  it("6. 중복 리드(24시간 내) 접수 시 알림 0회 생성", async () => {
    mockDuplicate = true;
    const { req, res, getStatus, getJson } = mockReq(makePayload());
    await handleAgentConsultationPost(req, res);

    expect(getStatus()).toBe(200);
    expect(getJson().status).toBe("duplicate");
    expect(mockNotifications).toHaveLength(0);
  });

  it("7. 알림 전송 실패(throw)해도 접수 응답 200은 성공적으로 반환된다", async () => {
    mockNotifThrow = true;
    const { req, res, getStatus, getJson } = mockReq(makePayload());
    await handleAgentConsultationPost(req, res);

    expect(getStatus()).toBe(200);
    expect(getJson().status).toBe("pending_confirmation");
    expect(captureServerError).toHaveBeenCalledWith(expect.any(Error), { stage: "agentIntake.notify" });
  });
});
