import { describe, it, expect, vi, beforeEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { handleAgentConsultationPost, AgentIntakeSchema } from "./routers/agentIntake.js";

vi.mock("./db.js", () => ({
  createConsultationRequest: vi.fn().mockResolvedValue("consultation-mock-123"),
  getConsultationRequestById: vi.fn().mockResolvedValue(null),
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
  checkDuplicateLead: vi.fn().mockResolvedValue({ isDuplicate: false }),
}));

vi.mock("./_core/monitoring.js", () => ({
  captureServerError: vi.fn(),
}));

vi.mock("./db/rateGuard.js", () => {
  let ipCount = 0;
  return {
    rateGuard: {
      hashPhoneNumber: (p: string) => "mock_hash_" + p,
      checkRateGuardLimit: vi.fn().mockImplementation(async (key: string) => {
        if (key.startsWith("agent:ip:blocked-ip")) {
          return { allowed: false, remainingMs: 3600000 };
        }
        if (key.startsWith("agent:ip:")) {
          ipCount++;
          if (ipCount > 10) {
            return { allowed: false, remainingMs: 3600000 };
          }
        }
        return { allowed: true };
      }),
      checkPhoneRateGuard: vi.fn().mockResolvedValue({ allowed: true }),
    },
  };
});

function createMockReqRes(body: any, ip: string = "127.0.0.1") {
  const req: any = { body, ip, headers: {} };
  let statusCode = 200;
  let jsonResult: any = null;
  const res: any = {
    status: (code: number) => {
      statusCode = code;
      return res;
    },
    json: (data: any) => {
      jsonResult = data;
      return res;
    },
  };
  return { req, res, getStatus: () => statusCode, getJson: () => jsonResult };
}

describe("Agent Intake API (M53-B)", () => {
  const validPayload = {
    name: "홍길동",
    phone: "010-1234-5678",
    productInterest: ["아이콘 정수기2"],
    housingType: "아파트",
    preferredTime: "오후 2시",
    consentAsserted: true,
    agent: {
      name: "CowayAgent",
      version: "1.0.0",
      contact: "agent@coway.test",
    },
    idempotencyKey: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  };

  it("1. phone 누락 시 400 에러를 반환한다", async () => {
    const invalidPayload: any = { ...validPayload };
    delete invalidPayload.phone;
    const { req, res, getStatus, getJson } = createMockReqRes(invalidPayload);
    await handleAgentConsultationPost(req, res);
    expect(getStatus()).toBe(400);
    expect(getJson().error).toBe("BAD_REQUEST");
  });

  it("2. 스키마 외 초과 필드(strict) 제출 시 400 에러로 거부된다", async () => {
    const payloadWithExtra = { ...validPayload, unauthorizedField: "malicious_payload" };
    const { req, res, getStatus } = createMockReqRes(payloadWithExtra);
    await handleAgentConsultationPost(req, res);
    expect(getStatus()).toBe(400);
  });

  it("3. 정상 접수 시 200 반환 및 응답에 portalToken이 절대 노출되지 않는다", async () => {
    const { req, res, getStatus, getJson } = createMockReqRes(validPayload);
    await handleAgentConsultationPost(req, res);
    expect(getStatus()).toBe(200);
    const body = getJson();
    expect(body.status).toBe("pending_confirmation");
    expect(body.message).toContain("고객 확인 후 접수가 확정됩니다");
    expect(body.portalToken).toBeUndefined();
    expect(Object.keys(body)).not.toContain("portalToken");
  });

  it("4. IP당 10회 초과 시 11회째 요청에 429 레이트리밋 에러를 반환한다", async () => {
    const { req, res, getStatus, getJson } = createMockReqRes(validPayload, "blocked-ip");
    await handleAgentConsultationPost(req, res);
    expect(getStatus()).toBe(429);
    expect(getJson().error).toBe("TOO_MANY_REQUESTS");
  });

  it("5. llms.txt 및 openapi.json 정적 명세 파일이 존재하며 유효한 JSON이다", () => {
    const pubDir = path.resolve(__dirname, "../client/public");
    const llmsPath = path.join(pubDir, "llms.txt");
    const openapiPath = path.join(pubDir, "openapi.json");
    expect(fs.existsSync(llmsPath)).toBe(true);
    expect(fs.existsSync(openapiPath)).toBe(true);
    const openapiRaw = fs.readFileSync(openapiPath, "utf8");
    const parsed = JSON.parse(openapiRaw);
    expect(parsed.openapi).toBeDefined();
    expect(parsed.paths["/agent/consultations"]).toBeDefined();
  });
});
