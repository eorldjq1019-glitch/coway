import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  confirmAgentConsultation,
  getAgentConsultationByToken,
  recordAgentIntakeReceived,
  recordAgentIntakeConfirmed,
  expireUnconfirmedAgentIntakes,
} from "./db/agentIntake.js";
import { handleAgentConfirmPost, handleAgentConfirmGet } from "./routers/agentIntake.js";

const mockDocs: Record<string, any> = {};
const mockAuditLogs: any[] = [];
const mockRateGuard: Record<string, any> = {};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (col: string) => {
      if (col === "auditLogs") {
        return {
          add: vi.fn().mockImplementation(async (d: any) => {
            mockAuditLogs.push(d);
            return { id: `audit_${mockAuditLogs.length}` };
          }),
        };
      }
      if (col === "rate_guard") {
        return {
          doc: (key: string) => ({
            get: vi.fn().mockImplementation(async () => {
              const d = mockRateGuard[key];
              return { exists: !!d, data: () => d };
            }),
            set: vi.fn().mockImplementation(async (d: any) => {
              mockRateGuard[key] = d;
            }),
          }),
        };
      }
      if (col === "consultationRequests") {
        return {
          doc: (id: string) => ({
            get: vi.fn().mockImplementation(async () => {
              const d = mockDocs[id];
              return { exists: !!d, id, data: () => d };
            }),
            update: vi.fn().mockImplementation(async (p: any) => {
              if (mockDocs[id]) Object.assign(mockDocs[id], p);
            }),
          }),
          where: (field: string, _op: string, val: any) => ({
            where: () => ({
              limit: () => ({
                get: vi.fn().mockImplementation(async () => {
                  const matched = Object.entries(mockDocs)
                    .filter(([_, d]) => d.source === "agent" && d.status === "agent_pending_confirmation")
                    .map(([k, v]) => ({ id: k, ref: { update: (p: any) => Object.assign(v, p) }, data: () => v }));
                  return { empty: matched.length === 0, docs: matched };
                }),
              }),
            }),
            limit: () => ({
              get: vi.fn().mockImplementation(async () => {
                // (h) Firestore 목은 필드 일치만 매칭 (doc-ID 매칭 k === val 제거)
                const matched = Object.entries(mockDocs)
                  .filter(([_, v]) => v[field] === val)
                  .map(([k, v]) => ({ id: k, ref: { update: (p: any) => Object.assign(v, p) }, data: () => v }));
                return { empty: matched.length === 0, docs: matched };
              }),
            }),
          }),
        };
      }
      return { doc: vi.fn(), where: vi.fn(), get: vi.fn(), add: vi.fn() };
    },
    batch: () => ({
      update: (ref: any, patch: any) => ref.update(patch),
      commit: vi.fn().mockResolvedValue(undefined),
    }),
  },
}));

function mockReqRes(body: any = {}, params: any = {}, ip: string = "127.0.0.1") {
  const req: any = { body, params, ip, headers: {} };
  let status = 200, json: any = null;
  const res: any = {
    status: (c: number) => { status = c; return res; },
    json: (d: any) => { json = d; return res; },
  };
  return { req, res, getStatus: () => status, getJson: () => json };
}

describe("Agent Intake Confirmation Security & Lifecycle (FIX5-A)", () => {
  beforeEach(() => {
    for (const k of Object.keys(mockDocs)) delete mockDocs[k];
    for (const k of Object.keys(mockRateGuard)) delete mockRateGuard[k];
    mockAuditLogs.length = 0;
  });

  it("(a) 응답 id로 confirm 시 404, confirmationToken으로 confirm 시 200 confirmed", async () => {
    mockDocs["lead-uuid-101"] = {
      id: "lead-uuid-101",
      confirmationToken: "secret_tok_101",
      status: "agent_pending_confirmation",
      source: "agent",
      phone: "010-9876-5432",
    };

    // Attack: 에이전트가 응답 id(문서 ID)로 확정 시도 -> 404
    const attack = mockReqRes({ token: "lead-uuid-101" }, {}, "1.1.1.1");
    await handleAgentConfirmPost(attack.req, attack.res);
    expect(attack.getStatus()).toBe(404);

    // Normal: 실제 confirmationToken으로 고객 확정 -> 200
    const normal = mockReqRes({ token: "secret_tok_101" }, {}, "1.1.1.2");
    await handleAgentConfirmPost(normal.req, normal.res);
    expect(normal.getStatus()).toBe(200);
    expect(normal.getJson().status).toBe("confirmed");
  });

  it("(b) 웹 리드(source: web) 토큰으로 confirm 시 409 거부", async () => {
    mockDocs["lead-web-01"] = {
      id: "lead-web-01",
      confirmationToken: "web_tok_01",
      status: "new",
      source: "web",
    };
    const call = mockReqRes({ token: "web_tok_01" });
    await handleAgentConfirmPost(call.req, call.res);
    expect(call.getStatus()).toBe(409);
  });

  it("(c) 73시간 경과 접수 confirm 시 410 반환 및 status expired 전환", async () => {
    mockDocs["lead-stale-01"] = {
      id: "lead-stale-01",
      confirmationToken: "stale_tok_01",
      status: "agent_pending_confirmation",
      source: "agent",
      createdAt: new Date(Date.now() - 73 * 3600_000),
    };
    const call = mockReqRes({ token: "stale_tok_01" });
    await handleAgentConfirmPost(call.req, call.res);
    expect(call.getStatus()).toBe(410);
    expect(mockDocs["lead-stale-01"].status).toBe("expired");
  });

  it("(d) confirm 2회 연속 호출 시 토큰 소거로 2회째 404 반환", async () => {
    mockDocs["lead-once-01"] = {
      id: "lead-once-01",
      confirmationToken: "once_tok_01",
      status: "agent_pending_confirmation",
      source: "agent",
    };
    const first = mockReqRes({ token: "once_tok_01" }, {}, "10.0.0.1");
    await handleAgentConfirmPost(first.req, first.res);
    expect(first.getStatus()).toBe(200);

    const second = mockReqRes({ token: "once_tok_01" }, {}, "10.0.0.2");
    await handleAgentConfirmPost(second.req, second.res);
    expect(second.getStatus()).toBe(404);
  });

  it("(e) GET /api/agent/confirm/:token 응답 JSON에 원문 phone 0건", async () => {
    const rawPhone = "010-9876-5432";
    mockDocs["lead-mask-01"] = {
      id: "lead-mask-01",
      name: "홍길동",
      phone: rawPhone,
      confirmationToken: "mask_tok_01",
      status: "agent_pending_confirmation",
      source: "agent",
      planJson: { productIds: ["icon-water-2"] },
    };
    const call = mockReqRes({}, { token: "mask_tok_01" });
    await handleAgentConfirmGet(call.req, call.res);
    expect(call.getStatus()).toBe(200);
    const bodyStr = JSON.stringify(call.getJson());
    expect(bodyStr).not.toContain(rawPhone);
    expect(call.getJson().maskedPhone).toContain("****");
  });

  it("(f) confirm 21회 호출 시 21회째 429 레이트리밋 반환", async () => {
    const fixedIp = "192.168.10.99";
    mockDocs["lead-rate-01"] = {
      id: "lead-rate-01",
      confirmationToken: "rate_tok_01",
      status: "agent_pending_confirmation",
      source: "agent",
    };
    let lastStatus = 200;
    for (let i = 0; i < 21; i++) {
      const call = mockReqRes({ token: `dummy_token_${i}` }, {}, fixedIp);
      await handleAgentConfirmPost(call.req, call.res);
      lastStatus = call.getStatus();
    }
    expect(lastStatus).toBe(429);
  });
});
