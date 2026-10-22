import { describe, it, expect, vi, beforeEach } from "vitest";
const mockUpdates: any[] = [], mockCreates: any[] = [];
let mockPreLead: Record<string, any> = {}, mockTxLead: Record<string, any> = {}, txFailAudit = false;
const mockCreateAuditLog = vi.fn(async () => undefined);

const mockTx = {
  get: vi.fn(async (ref: any) => ({ exists: true, id: ref?.id || "doc-1", data: () => ({ id: ref?.id || "doc-1", ...mockTxLead }) })),
  update: vi.fn((ref: any, patch: any) => { mockUpdates.push({ id: ref?.id || "doc-1", patch }); }),
  set: vi.fn(),
  create: vi.fn((ref: any, data: any) => { if (txFailAudit) throw new Error("TX_AUDIT_FAIL"); mockCreates.push({ id: ref?.id, data }); }),
};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => ({
      doc: (id = "gen-id") => ({ id, path: `${name}/${id}`, get: vi.fn(async () => ({ exists: true, id, data: () => ({ id, ...mockTxLead }) })) }),
    }),
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => cb(mockTx)),
  },
}));

vi.mock("./leadAccessHelpers.js", async (orig) => ({
  ...(await orig<any>()),
  assertLeadAccessById: vi.fn(async () => ({ id: "c1", branchId: "b-A", ...mockPreLead })),
}));
vi.mock("./db.js", async (orig) => ({ ...(await orig<any>()), createAuditLog: (...a: any[]) => mockCreateAuditLog(...a) }));
vi.mock("./db/consultationLockFlag.js", () => ({ isConsultationLockEnabled: vi.fn().mockResolvedValue(true) }));

import { adminOpsRouter } from "./routers/adminOps.js";
import { leadInboxRouter } from "./routers/leadInbox.js";
import { resetRateLimitForTests } from "./rateLimit.js";

const agentA = { openId: "agent-A", role: "agent", branchId: "b-A" };
const managerA = { openId: "mgr-A", role: "manager", branchId: "b-A" };
const pres = { openId: "pres-1", role: "president" };
const callAdminOps = (user: any) => adminOpsRouter.createCaller({ user } as any);
const callInbox = (user: any) => leadInboxRouter.createCaller({ user } as any);

describe("PL-B5b 1. 범용 수정 전이 검사", () => {
  beforeEach(() => { mockUpdates.length = 0; mockCreates.length = 0; mockTxLead = { branchId: "b-A" }; });

  it("completed -> new 거부 및 쓰기 0", async () => {
    mockTxLead = { branchId: "b-A", status: "completed" };
    await expect(callAdminOps(pres).updateConsultationRequest({ id: "c1", status: "new" })).rejects.toMatchObject({ code: "BAD_REQUEST", message: expect.stringContaining("completed → new") });
    expect(mockUpdates).toHaveLength(0);
  });
  it("new -> contacted 통과", async () => {
    mockTxLead = { branchId: "b-A", status: "new" };
    expect((await callAdminOps(pres).updateConsultationRequest({ id: "c1", status: "contacted" })).success).toBe(true);
    expect(mockUpdates).toHaveLength(1);
  });
  it("같은 status 재전송 통과 및 diff 0 쓰기 없음", async () => {
    mockTxLead = { branchId: "b-A", status: "contacted" };
    expect((await callAdminOps(pres).updateConsultationRequest({ id: "c1", status: "contacted" })).success).toBe(true);
    expect(mockUpdates).toHaveLength(0);
  });
  it("leadStage won -> new / new -> won 거부", async () => {
    mockTxLead = { branchId: "b-A", leadStage: "won" };
    await expect(callAdminOps(pres).updateConsultationRequest({ id: "c1", leadStage: "new" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    mockTxLead = { branchId: "b-A", leadStage: "new" };
    await expect(callAdminOps(pres).updateConsultationRequest({ id: "c1", leadStage: "won" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
  it("leadStage new -> qualified 통과 및 undefined -> qualified 통과", async () => {
    mockTxLead = { branchId: "b-A", leadStage: "new" };
    expect((await callAdminOps(pres).updateConsultationRequest({ id: "c1", leadStage: "qualified" })).success).toBe(true);
    mockTxLead = { branchId: "b-A" };
    expect((await callAdminOps(pres).updateConsultationRequest({ id: "c1", leadStage: "qualified" })).success).toBe(true);
  });
  it.each(["", "   ", "bogus"])("현재 leadStage '%s'에서 won -> BAD_REQUEST 및 쓰기 0", async (bad) => {
    mockTxLead = { branchId: "b-A", leadStage: bad };
    await expect(callAdminOps(pres).updateConsultationRequest({ id: "c1", leadStage: "won" }))
      .rejects.toMatchObject({ code: "BAD_REQUEST", message: "현재 단계 값이 올바르지 않습니다. 관리자에게 문의하세요." });
    expect(mockUpdates).toHaveLength(0);
  });
  it("agent_pending_confirmation 건에 status -> CONFLICT 유지", async () => {
    mockTxLead = { branchId: "b-A", status: "agent_pending_confirmation" };
    await expect(callAdminOps(pres).updateConsultationRequest({ id: "c1", status: "contacted" }))
      .rejects.toMatchObject({ code: "CONFLICT", message: "고객이 확인 링크에서 동의해야 확정됩니다." });
  });
});

describe("PL-B5b 2. 선점 권한·감사 원자화 (claimLead)", () => {
  beforeEach(() => {
    mockUpdates.length = 0; mockCreates.length = 0; txFailAudit = false;
    mockCreateAuditLog.mockClear(); mockPreLead = { branchId: "b-A" }; mockTxLead = { branchId: "b-A" };
  });

  it("다른 상담원 담당 리드를 상담원이 선점 -> FORBIDDEN & 쓰기 0 & 감사 0", async () => {
    mockTxLead = { branchId: "b-A", assigneeId: "agent-B" };
    await expect(callInbox(agentA).claimLead({ id: "c1" }))
      .rejects.toMatchObject({ code: "FORBIDDEN", message: "다른 담당자에게 배정된 상담입니다. 팀장에게 재배정을 요청하세요." });
    expect(mockUpdates).toHaveLength(0); expect(mockCreates).toHaveLength(0);
  });
  it.each([
    { assigneeId: "", assignedToUserId: "agent-B" },
    { assigneeId: "  ", assignedToUserId: "agent-B" },
  ])("우선순위 빈값 건너뛰고 agent-B 감지 -> FORBIDDEN", async (leadData) => {
    mockTxLead = { branchId: "b-A", ...leadData };
    await expect(callInbox(agentA).claimLead({ id: "c1" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("{ assigneeId: 'agent-A', assignedToUserId: 'agent-B' } 를 A 가 -> 성공(첫 값 우선)", async () => {
    mockTxLead = { branchId: "b-A", assigneeId: "agent-A", assignedToUserId: "agent-B" };
    expect((await callInbox(agentA).claimLead({ id: "c1" })).success).toBe(true);
  });
  it("같은 상황 팀장 -> 성공 및 감사 previousAssigneeId 기록", async () => {
    mockTxLead = { branchId: "b-A", assigneeId: "agent-B" };
    expect((await callInbox(managerA).claimLead({ id: "c1" })).success).toBe(true);
    expect(mockCreates[0].data.afterJson.previousAssigneeId).toBe("agent-B");
  });
  it("담당자 없음 / 본인 담당 -> 성공", async () => {
    mockTxLead = { branchId: "b-A" };
    expect((await callInbox(agentA).claimLead({ id: "c1" })).success).toBe(true);
    mockTxLead = { branchId: "b-A", assigneeId: "agent-A" };
    expect((await callInbox(agentA).claimLead({ id: "c1" })).success).toBe(true);
  });
  it("감사 쓰기가 트랜잭션 안에서 실패 -> 오류 발생", async () => {
    txFailAudit = true; mockTxLead = { branchId: "b-A" };
    await expect(callInbox(agentA).claimLead({ id: "c1" })).rejects.toThrow("TX_AUDIT_FAIL");
  });
  it("기존 15분 잠금 CONFLICT 단언 유지", async () => {
    mockTxLead = { branchId: "b-A", lockedBy: { openId: "agent-B", name: "상담원B", lockedAt: new Date() } };
    await expect(callInbox(managerA).claimLead({ id: "c1" })).rejects.toMatchObject({ code: "CONFLICT" });
  });
  it("트랜잭션 밖 createAuditLog 호출 0회", async () => {
    mockTxLead = { branchId: "b-A" };
    await callInbox(agentA).claimLead({ id: "c1" });
    expect(mockCreateAuditLog).not.toHaveBeenCalled();
  });
});

describe("PL-B5b 3. 연락처 열람 사유·횟수 (unmaskConsultationPhone)", () => {
  beforeEach(() => {
    resetRateLimitForTests(); mockCreateAuditLog.mockClear();
    mockPreLead = { branchId: "b-A", phone: "01011112222" };
  });

  it("reason 없음 / ' a ' -> 입력 거부", async () => {
    await expect(callAdminOps(pres).unmaskConsultationPhone({ consultationId: "c1" } as any)).rejects.toThrow();
    await expect(callAdminOps(pres).unmaskConsultationPhone({ consultationId: "c1", reason: " a " })).rejects.toThrow();
  });
  it("정상 사유 -> 성공 및 감사 afterJson.reason trim", async () => {
    const res = await callAdminOps(pres).unmaskConsultationPhone({ consultationId: "c1", reason: "  상담 안내 전화  " });
    expect(res.phone).toBe("01011112222");
    expect(mockCreateAuditLog).toHaveBeenCalledWith(expect.objectContaining({
      afterJson: expect.objectContaining({ reason: "상담 안내 전화" }),
    }));
  });
  it("같은 사람 31번째 -> TOO_MANY_REQUESTS & 다른 사람은 별도 한도", async () => {
    for (let i = 0; i < 30; i++) {
      await callAdminOps(agentA).unmaskConsultationPhone({ consultationId: "c1", reason: "정상 열람 사유" });
    }
    mockCreateAuditLog.mockClear();
    await expect(callAdminOps(agentA).unmaskConsultationPhone({ consultationId: "c1", reason: "31번째 열람" }))
      .rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
    expect(mockCreateAuditLog).not.toHaveBeenCalled();
    const otherRes = await callAdminOps(managerA).unmaskConsultationPhone({ consultationId: "c1", reason: "다른 관리자 열람" });
    expect(otherRes.phone).toBe("01011112222");
  });
  it("감사 실패 -> 오류 및 phone 반환 없음", async () => {
    mockCreateAuditLog.mockRejectedValueOnce(new Error("AUDIT_FAILED"));
    await expect(callAdminOps(pres).unmaskConsultationPhone({ consultationId: "c1", reason: "정상 사유" })).rejects.toThrow("AUDIT_FAILED");
  });
});

describe("PL-B5b 5. 2라운드 보강 (트랜잭션 안 재검사 & 담당 필드 동기화)", () => {
  beforeEach(() => { mockUpdates.length = 0; });

  it("사전 조회는 A지점, 트랜잭션 재조회는 B지점 -> 거부 & 쓰기 0", async () => {
    mockPreLead = { branchId: "b-A", assigneeId: "agent-A" };
    mockTxLead = { branchId: "b-B", assigneeId: "agent-A" };
    await expect(callAdminOps(agentA).updateConsultationRequest({ id: "c1", priority: "high" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(callInbox(agentA).claimLead({ id: "c1" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mockUpdates).toHaveLength(0);
  });
  it("팀장이 선점 시 tx.update 에 assigneeId, assignedToUserId 모두 팀장 id", async () => {
    mockPreLead = { branchId: "b-A" };
    mockTxLead = { branchId: "b-A", assigneeId: "agent-B", assignedToUserId: "agent-B" };
    await callInbox(managerA).claimLead({ id: "c1" });
    expect(mockUpdates[0].patch).toMatchObject({ assigneeId: "mgr-A", assignedToUserId: "mgr-A" });
  });
});
