import { describe, it, expect, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { handleAgentConsultationPost } from "./routers/agentIntake.js";

const mockRateKeys: string[] = [];
let mockExistingLead: any = null;
let mockDuplicate = false;

vi.mock("./agent/agentConfirmSms.js", () => ({
  sendAgentConfirmSms: vi.fn().mockResolvedValue({ status: "held", reason: "flag_off" }),
}));

vi.mock("./db.js", () => ({
  createConsultationRequest: vi.fn().mockResolvedValue("consultation-mock-123"),
  getConsultationRequestById: vi.fn().mockImplementation(async () => mockExistingLead),
  createConsultationActivity: vi.fn().mockResolvedValue("act-123"),
  autoAssignLead: vi.fn().mockResolvedValue({ assignedTo: "agent-1" }),
  queueLeadAutomations: vi.fn().mockResolvedValue(undefined),
  listUsers: vi.fn().mockResolvedValue([]),
  createOperatorNotification: vi.fn().mockResolvedValue("notif-1"),
  recordReferralUsage: vi.fn().mockResolvedValue(undefined),
  validateReferralCode: vi.fn().mockResolvedValue({ valid: false }),
}));

vi.mock("./_core/firestore.js", () => ({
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
      add: vi.fn().mockResolvedValue({ id: "mock-audit-id" }),
    }),
  },
}));

vi.mock("./db/autoAssign.js", () => ({
  autoAssignLead: vi.fn().mockResolvedValue({ assignedTo: "agent-1" }),
  checkDuplicateLead: vi.fn().mockImplementation(async () => ({ isDuplicate: mockDuplicate, docId: "stolen-lead-id" })),
  createConsultationAtomic: vi.fn().mockImplementation(async (input: any) => {
    if (mockDuplicate) return { id: "stolen-lead-id", isDuplicate: true };
    return {
      id: input?.idempotencyKey || "consultation-mock-123",
      isDuplicate: false,
      portalToken: "pt-" + Math.random().toString(36).slice(2),
      portalExpiresAt: new Date(Date.now() + 86400000),
      confirmationToken: "ct-" + Math.random().toString(36).slice(2),
    };
  }),
}));

vi.mock("./_core/monitoring.js", () => ({ captureServerError: vi.fn() }));

vi.mock("./db/rateGuard.js", () => ({
  rateGuard: {
    hashPhoneNumber: (p: string) => `hash_${p.replace(/\D/g, "")}`,
    checkRateGuardLimit: vi.fn().mockImplementation(async (key: string) => {
      mockRateKeys.push(key);
      if (key.includes("blocked-ip")) return { allowed: false, remainingMs: 3600000 };
      return { allowed: true };
    }),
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

describe("Agent Intake API (FIX5-A)", () => {
  const validPayload = {
    name: "홍길동",
    phone: "010-1234-5678",
    productInterest: ["아이콘 정수기2"],
    housingType: "아파트",
    preferredTime: "오후 2시",
    consentAsserted: true,
    agent: { name: "CowayAgent", version: "1.0.0", contact: "agent@coway.test" },
    idempotencyKey: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  };

  it("1. phone 형식 오류 및 누락 시 400 에러를 반환한다", async () => {
    const invalid = { ...validPayload, phone: "02-123-4567" };
    const { req, res, getStatus } = mockReq(invalid);
    await handleAgentConsultationPost(req, res);
    expect(getStatus()).toBe(400);
  });

  it("2. agent.name 64자 초과 및 agent.contact 형식 오류 시 400 반환", async () => {
    const longName = { ...validPayload, agent: { ...validPayload.agent, name: "A".repeat(65) } };
    const res1 = mockReq(longName);
    await handleAgentConsultationPost(res1.req, res1.res);
    expect(res1.getStatus()).toBe(400);

    const badContact = { ...validPayload, agent: { ...validPayload.agent, contact: "not-an-email-or-url" } };
    const res2 = mockReq(badContact);
    await handleAgentConsultationPost(res2.req, res2.res);
    expect(res2.getStatus()).toBe(400);
  });

  it("3. 정상 접수 시 200 반환 및 응답에 portalToken이 절대 노출되지 않는다", async () => {
    mockDuplicate = false;
    const { req, res, getStatus, getJson } = mockReq(validPayload);
    await handleAgentConsultationPost(req, res);
    expect(getStatus()).toBe(200);
    expect(getJson().status).toBe("pending_confirmation");
    expect(getJson().portalToken).toBeUndefined();
  });

  it("4. (g) 010-1234-5678 과 01012345678은 정규화되어 동일 키로 카운트된다", async () => {
    mockRateKeys.length = 0;
    const r1 = mockReq({ ...validPayload, phone: "010-1234-5678" });
    await handleAgentConsultationPost(r1.req, r1.res);
    const key1 = mockRateKeys.find((k) => k.startsWith("agent:phone:"));

    mockRateKeys.length = 0;
    const r2 = mockReq({ ...validPayload, phone: "01012345678" });
    await handleAgentConsultationPost(r2.req, r2.res);
    const key2 = mockRateKeys.find((k) => k.startsWith("agent:phone:"));

    expect(key1).toBeDefined();
    expect(key1).toBe(key2);
  });

  it("5. 중복 리드 발생 시 기존 문서 id를 노출하지 않고 duplicate 상태만 반환한다", async () => {
    mockDuplicate = true;
    const { req, res, getStatus, getJson } = mockReq(validPayload);
    await handleAgentConsultationPost(req, res);
    expect(getStatus()).toBe(200);
    const body = getJson();
    expect(body.status).toBe("duplicate");
    expect(body.id).toBeUndefined();
    expect(JSON.stringify(body)).not.toContain("stolen-lead-id");
    mockDuplicate = false;
  });

  it("6. 멱등 재시도는 레이트리밋 앞에 위치하여 카운트를 소모하지 않는다", async () => {
    mockRateKeys.length = 0;
    mockExistingLead = { id: validPayload.idempotencyKey, status: "pending_confirmation" };
    const { req, res, getStatus } = mockReq(validPayload);
    await handleAgentConsultationPost(req, res);
    expect(getStatus()).toBe(200);
    expect(mockRateKeys.length).toBe(0);
    mockExistingLead = null;
  });

  it("7. llms.txt 및 openapi.json 정적 명세 파일이 존재하며 유효한 JSON이다", () => {
    const pubDir = path.resolve(__dirname, "../client/public");
    expect(fs.existsSync(path.join(pubDir, "llms.txt"))).toBe(true);
    const openapi = JSON.parse(fs.readFileSync(path.join(pubDir, "openapi.json"), "utf8"));
    expect(openapi.openapi).toBeDefined();
    expect(openapi.paths["/agent/consultations"]).toBeDefined();
  });
});
