import { describe, it, expect, vi, beforeEach } from "vitest";

const mockUpdate = vi.fn(async (..._a: any[]) => undefined);
let mockDocData: Record<string, any> = {};

vi.mock("./db.js", async (orig) => ({
  ...(await orig<any>()),
  updateConsultationRequest: (...a: any[]) => mockUpdate(...a),
  createConsultationActivity: vi.fn(async () => undefined),
  createAuditLog: vi.fn(async () => undefined),
}));
vi.mock("./leadAccessHelpers.js", async (orig) => ({ ...(await orig<any>()), assertLeadAccessById: vi.fn(async () => undefined) }));
vi.mock("./db/assignableGuard.js", () => ({
  assertAssignableUser: vi.fn(async () => undefined),
}));
vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => ({
      doc: (id: string) => ({
        id,
        path: `${name}/${id}`,
        get: vi.fn(async () => ({ exists: true, id, data: () => ({ id, ...mockDocData }) })),
      }),
    }),
    runTransaction: async (cb: (tx: any) => Promise<any>) => {
      const tx = {
        get: vi.fn(async (ref: any) => ({ exists: true, id: ref.id, data: () => ({ id: ref.id, ...mockDocData }) })),
        update: vi.fn((ref: any, patch: any) => {
          mockUpdate(ref.id, patch);
        }),
        set: vi.fn(),
        create: vi.fn(),
      };
      return cb(tx);
    },
  },
}));

import { adminOpsRouter } from "./routers/adminOps.js";

const callAs = (user: any, input: any) =>
  adminOpsRouter.createCaller({ user } as any).updateConsultationRequest(input);

const call = (input: any) =>
  callAs({ openId: "pres-1", role: "president" }, input);

describe("updateConsultationRequest: 담당 두 필드 동기화", () => {
  beforeEach(() => {
    mockUpdate.mockClear();
    mockDocData = { branchId: "b1" };
  });

  it("assigneeId 지정 → assigneeId·assignedToUserId 동일", async () => {
    await call({ id: "c1", assigneeId: "u1", assigneeName: "홍" });
    const patch = mockUpdate.mock.calls[0][1];
    expect(patch.assigneeId).toBe("u1");
    expect(patch.assignedToUserId).toBe("u1");
  });

  it("assigneeId null → 둘 다 null", async () => {
    await call({ id: "c1", assigneeId: null, assigneeName: null });
    const patch = mockUpdate.mock.calls[0][1];
    expect(patch.assigneeId).toBeNull();
    expect(patch.assignedToUserId).toBeNull();
  });

  it("assigneeId 미전달 → 두 키 모두 없음", async () => {
    await call({ id: "c1", priority: "high" });
    const patch = mockUpdate.mock.calls[0][1];
    expect("assigneeId" in patch).toBe(false);
    expect("assignedToUserId" in patch).toBe(false);
  });
});

describe("AS2: 상담 담당자 지정·변경·해제 권한 제어", () => {
  beforeEach(() => {
    mockUpdate.mockClear();
    mockDocData = { branchId: "b1" };
  });

  it("상담원이 담당자 변경 시 FORBIDDEN & Firestore 쓰기 0회", async () => {
    mockDocData = { branchId: "b1", assigneeId: "agent-1", assignedToUserId: "agent-1" };
    const agentUser = { openId: "agent-1", role: "agent", branchId: "b1" };

    await expect(
      callAs(agentUser, { id: "c1", assigneeId: "agent-2" })
    ).rejects.toThrow("담당자 지정·변경은 팀장 이상만 할 수 있습니다.");

    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("상담원이 담당자 해제(null) 시도 시 FORBIDDEN & 쓰기 0회", async () => {
    mockDocData = { branchId: "b1", assigneeId: "agent-1", assignedToUserId: "agent-1" };
    const agentUser = { openId: "agent-1", role: "agent", branchId: "b1" };

    await expect(
      callAs(agentUser, { id: "c1", assigneeId: null })
    ).rejects.toThrow("담당자 지정·변경은 팀장 이상만 할 수 있습니다.");

    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("상담원이 메모만 바꾸면(담당자 같은 값 전달) 통과 및 쓰기 발생", async () => {
    mockDocData = { branchId: "b1", assigneeId: "agent-1", assignedToUserId: "agent-1", operatorNote: "구 메모" };
    const agentUser = { openId: "agent-1", role: "agent", branchId: "b1" };

    const res = await callAs(agentUser, { id: "c1", assigneeId: "agent-1", operatorNote: "신규 메모" });
    expect(res.success).toBe(true);
    expect(mockUpdate).toHaveBeenCalledTimes(1);
    const patch = mockUpdate.mock.calls[0][1];
    expect(patch.operatorNote).toBe("신규 메모");
  });

  it("상담원이 담당자 필드 없이 메모만 바꾸면 통과 및 쓰기 발생", async () => {
    mockDocData = { branchId: "b1", assigneeId: "agent-1", assignedToUserId: "agent-1", operatorNote: "구 메모" };
    const agentUser = { openId: "agent-1", role: "agent", branchId: "b1" };

    const res = await callAs(agentUser, { id: "c1", operatorNote: "단독 메모 수정" });
    expect(res.success).toBe(true);
    expect(mockUpdate).toHaveBeenCalledTimes(1);
  });

  it("팀장이 담당자 변경 시 통과 및 쓰기 발생", async () => {
    mockDocData = { branchId: "b1", assigneeId: "agent-1", assignedToUserId: "agent-1" };
    const managerUser = { openId: "mgr-1", role: "manager", branchId: "b1" };

    const res = await callAs(managerUser, { id: "c1", assigneeId: "agent-2", assigneeName: "이상담" });
    expect(res.success).toBe(true);
    expect(mockUpdate).toHaveBeenCalledTimes(1);
    const patch = mockUpdate.mock.calls[0][1];
    expect(patch.assigneeId).toBe("agent-2");
    expect(patch.assignedToUserId).toBe("agent-2");
  });
});
