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

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      collection: (col: string) => {
        if (col === "auditLogs") {
          return {
            add: vi.fn().mockImplementation(async (data: any) => {
              mockAuditLogs.push(data);
              return { id: "audit_" + mockAuditLogs.length };
            }),
          };
        }
        if (col === "consultationRequests") {
          return {
            doc: (id: string) => ({
              get: vi.fn().mockImplementation(async () => {
                const data = mockDocs[id];
                return { exists: !!data, id, data: () => data };
              }),
              update: vi.fn().mockImplementation(async (patch: any) => {
                if (mockDocs[id]) {
                  Object.assign(mockDocs[id], patch);
                }
              }),
            }),
            where: (field: string, op: string, val: any) => ({
              where: (f2: string, op2: string, v2: any) => ({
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
              }),
              limit: () => ({
                get: vi.fn().mockImplementation(async () => {
                  const matched = Object.entries(mockDocs)
                    .filter(([k, v]) => v[field] === val || k === val)
                    .map(([k, v]) => ({
                      id: k,
                      ref: { update: (p: any) => Object.assign(v, p) },
                      data: () => v,
                    }));
                  return { empty: matched.length === 0, docs: matched };
                }),
              }),
            }),
            get: vi.fn().mockResolvedValue({ empty: true, docs: [] }),
          };
        }
        return { doc: vi.fn(), where: vi.fn(), get: vi.fn(), add: vi.fn() };
      },
      batch: () => ({
        update: (ref: any, patch: any) => ref.update(patch),
        commit: vi.fn().mockResolvedValue(undefined),
      }),
    },
  };
});

describe("Agent Intake Confirmation & Lifecycle (M53-B)", () => {
  beforeEach(() => {
    for (const k of Object.keys(mockDocs)) delete mockDocs[k];
    mockAuditLogs.length = 0;
  });

  it("1. 신규 대리 접수 생성 직후 상태는 agent_pending_confirmation 이다", async () => {
    mockDocs["lead-agent-01"] = {
      id: "lead-agent-01",
      name: "이순신",
      phone: "010-9876-5432",
      confirmationToken: "token_agent_01",
      status: "agent_pending_confirmation",
      leadStage: "agent_pending_confirmation",
      source: "agent",
    };

    const record = await getAgentConsultationByToken("token_agent_01");
    expect(record).toBeDefined();
    expect(record?.status).toBe("agent_pending_confirmation");
    expect(record?.name).toBe("이순신");
  });

  it("2. 고객 확인 승인 시 status가 confirmed로 전환되고 consentConfirmedAt이 기록된다", async () => {
    mockDocs["lead-agent-01"] = {
      id: "lead-agent-01",
      name: "이순신",
      phone: "010-9876-5432",
      confirmationToken: "token_agent_01",
      status: "agent_pending_confirmation",
      source: "agent",
    };

    const res = await confirmAgentConsultation("token_agent_01");
    expect(res.status).toBe("confirmed");
    expect(res.alreadyConfirmed).toBe(false);

    const updated = mockDocs["lead-agent-01"];
    expect(updated.status).toBe("confirmed");
    expect(updated.consentConfirmedAt).toBeDefined();
  });

  it("3. 이미 확인된 토큰으로 재호출 시 alreadyConfirmed: true를 반환한다", async () => {
    mockDocs["lead-agent-02"] = {
      id: "lead-agent-02",
      status: "confirmed",
      confirmationToken: "token_agent_02",
    };

    const res = await confirmAgentConsultation("token_agent_02");
    expect(res.status).toBe("confirmed");
    expect(res.alreadyConfirmed).toBe(true);
  });

  it("4. 접수 및 확인 감사로그 2종(agent_intake_received, agent_intake_confirmed)이 auditLogs에 WORM 기록된다", async () => {
    await recordAgentIntakeReceived({
      consultationId: "consultation-audit-01",
      agent: { name: "AgentBot", version: "2.0" },
      ip: "192.168.1.100",
      submittedFields: ["name", "phone", "productInterest"],
      idempotencyKey: "uuid-audit-key-1",
    });

    await recordAgentIntakeConfirmed({
      consultationId: "consultation-audit-01",
    });

    expect(mockAuditLogs.length).toBe(2);
    expect(mockAuditLogs[0].action).toBe("agent_intake_received");
    expect(mockAuditLogs[0].ipHash).toBeDefined();
    expect(mockAuditLogs[1].action).toBe("agent_intake_confirmed");
  });

  it("5. 72시간 경과한 미확인 접수는 expired로 전환되고 전화번호가 비식별화된다", async () => {
    mockDocs["lead-stale-01"] = {
      id: "lead-stale-01",
      name: "강감찬",
      phone: "010-5555-6666",
      source: "agent",
      status: "agent_pending_confirmation",
      createdAt: new Date(Date.now() - 80 * 3600_000), // 80 hours ago
    };

    const result = await expireUnconfirmedAgentIntakes();
    expect(result.expiredCount).toBe(1);
    expect(mockDocs["lead-stale-01"].status).toBe("expired");
    expect(mockDocs["lead-stale-01"].phone).toBe("010-****-****");
  });

  it("6. Express 핸들러를 통한 확인 요청이 200과 함께 정상 완료된다", async () => {
    mockDocs["lead-exp-01"] = {
      id: "lead-exp-01",
      confirmationToken: "exp_token_01",
      status: "agent_pending_confirmation",
    };

    let statusCode = 200;
    let jsonResult: any = null;
    const req: any = { body: { token: "exp_token_01" } };
    const res: any = {
      status: (c: number) => { statusCode = c; return res; },
      json: (d: any) => { jsonResult = d; return res; },
    };

    await handleAgentConfirmPost(req, res);
    expect(statusCode).toBe(200);
    expect(jsonResult.ok).toBe(true);
    expect(jsonResult.status).toBe("confirmed");
  });
});
