import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";

const mockStore: Record<string, any> = {};
const mockUpdates: Array<{ id: string; patch: any }> = [];

vi.mock("../leadAccessHelpers.js", () => ({
  assertLeadAccessById: vi.fn(async () => undefined),
  assertLeadAccess: vi.fn(),
}));

vi.mock("../db/txAudit.js", () => ({
  txAuditLog: vi.fn(),
}));

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => ({
      doc: (id: string = "gen-id") => ({
        id,
        path: `${name}/${id}`,
        get: vi.fn(async () => {
          const d = mockStore[id];
          return { exists: d !== undefined, id, data: () => d };
        }),
      }),
    }),
    runTransaction: async (cb: (tx: any) => Promise<any>) => {
      const tx = {
        get: vi.fn(async (ref: any) => {
          const d = mockStore[ref.id];
          return { exists: d !== undefined, id: ref.id, data: () => d };
        }),
        update: vi.fn((ref: any, patch: any) => {
          mockUpdates.push({ id: ref.id, patch });
          if (mockStore[ref.id]) Object.assign(mockStore[ref.id], patch);
        }),
        set: vi.fn(),
        create: vi.fn(),
      };
      return cb(tx);
    },
  },
}));

import { runUpdateConsultationRequest } from "../procedures/updateConsultationRequest.js";

describe("AGT1c 2차 — 관리자 상태 변경 동의 우회 차단 (agentConsentGuard)", () => {
  beforeEach(() => {
    for (const k of Object.keys(mockStore)) delete mockStore[k];
    mockUpdates.length = 0;
  });

  it("1. status agent_pending_confirmation 건을 관리자가 status new로 변경 시도 → 409 AGENT_CONSENT_PENDING 및 문서 변경 0", async () => {
    mockStore["agent-lead-1"] = {
      id: "agent-lead-1",
      source: "agent",
      status: "agent_pending_confirmation",
      consentState: "pending",
      consent: false,
    };

    await expect(
      runUpdateConsultationRequest(
        { id: "agent-lead-1", status: "new" },
        { user: { openId: "admin-1" } }
      )
    ).rejects.toMatchObject({
      code: "CONFLICT",
      message: "고객이 확인 링크에서 동의해야 확정됩니다.",
    });

    expect(mockUpdates.length).toBe(0);
    expect(mockStore["agent-lead-1"].status).toBe("agent_pending_confirmation");
  });

  it("2. source agent & consentState 미확정 건에 status + operatorNote 동시 요청 시 전체 거부(부분 반영 금지) 및 문서 변경 0", async () => {
    mockStore["agent-lead-2"] = {
      id: "agent-lead-2",
      source: "agent",
      status: "agent_pending_confirmation",
      consentState: "pending",
      operatorNote: null,
    };

    await expect(
      runUpdateConsultationRequest(
        { id: "agent-lead-2", status: "contacted", operatorNote: "임의메모작성" },
        { user: { openId: "admin-1" } }
      )
    ).rejects.toMatchObject({
      code: "CONFLICT",
      message: "고객이 확인 링크에서 동의해야 확정됩니다.",
    });

    expect(mockUpdates.length).toBe(0);
    expect(mockStore["agent-lead-2"].operatorNote).toBeNull();
    expect(mockStore["agent-lead-2"].status).toBe("agent_pending_confirmation");
  });

  it("3. 일반 상담(source: home_tour) 건은 기존대로 관리자가 status 변경 가능", async () => {
    mockStore["human-lead-1"] = {
      id: "human-lead-1",
      source: "home_tour",
      status: "new",
      consent: true,
    };

    const res = await runUpdateConsultationRequest(
      { id: "human-lead-1", status: "contacted" },
      { user: { openId: "admin-1" } }
    );
    expect(res.success).toBe(true);
    expect(mockUpdates.length).toBe(1);
    expect(mockStore["human-lead-1"].status).toBe("contacted");
  });

  it("4. 고객 동의가 완료된 에이전트 건(consentState: customer_confirmed)은 관리자가 status 변경 가능", async () => {
    mockStore["confirmed-agent-lead"] = {
      id: "confirmed-agent-lead",
      source: "agent",
      status: "new",
      consentState: "customer_confirmed",
      consent: true,
    };

    const res = await runUpdateConsultationRequest(
      { id: "confirmed-agent-lead", status: "contacted" },
      { user: { openId: "admin-1" } }
    );
    expect(res.success).toBe(true);
    expect(mockUpdates.length).toBe(1);
    expect(mockStore["confirmed-agent-lead"].status).toBe("contacted");
  });

  it("5. 에이전트 대기 건이라도 status 변경 없는 일반 필드(operatorNote 등) 변경은 정상 수행", async () => {
    mockStore["agent-lead-note"] = {
      id: "agent-lead-note",
      source: "agent",
      status: "agent_pending_confirmation",
      consentState: "pending",
      operatorNote: null,
    };

    const res = await runUpdateConsultationRequest(
      { id: "agent-lead-note", operatorNote: "관리자 참고 사항 기록" },
      { user: { openId: "admin-1" } }
    );
    expect(res.success).toBe(true);
    expect(mockUpdates.length).toBe(1);
    expect(mockStore["agent-lead-note"].operatorNote).toBe("관리자 참고 사항 기록");
    expect(mockStore["agent-lead-note"].status).toBe("agent_pending_confirmation");
  });
});
