import { describe, expect, it, vi } from "vitest";
import { TRPCError } from "@trpc/server";
import { resolveBranchScope, toLeadListItem, assertLeadAccessById, assertLeadAccess, leadAssigneeOf } from "./leadAccessHelpers.js";
import * as crmDb from "./db/crm.js";

describe("leadAccessHelpers - resolveBranchScope 3케이스", () => {
  it("(1) president / super_admin 은 전 지점({ kind: 'all' })을 반환한다", () => {
    const presResult = resolveBranchScope({ role: "president", branchId: undefined });
    expect(presResult).toEqual({ kind: "all" });

    const superAdminResult = resolveBranchScope({ role: "super_admin", branchId: null });
    expect(superAdminResult).toEqual({ kind: "all" });
  });

  it("(2) 소속 지점이 있는 agent/manager 는 { kind: 'only', branchId } 를 반환한다", () => {
    const agentResult = resolveBranchScope({ role: "agent", branchId: "gangnam" });
    expect(agentResult).toEqual({ kind: "only", branchId: "gangnam" });

    const managerResult = resolveBranchScope({ role: "manager", branchId: "bundang" });
    expect(managerResult).toEqual({ kind: "only", branchId: "bundang" });

    const branchMgrResult = resolveBranchScope({ role: "branch_manager", branchId: "songpa" });
    expect(branchMgrResult).toEqual({ kind: "only", branchId: "songpa" });
  });

  it("(3) 소속 지점이 없는 비-president 는 fail-closed(FORBIDDEN '소속 지점이 없습니다') 처리된다", () => {
    expect(() => resolveBranchScope({ role: "manager", branchId: null })).toThrowError(
      expect.objectContaining({ code: "FORBIDDEN", message: "소속 지점이 없습니다." })
    );
    expect(() => resolveBranchScope({ role: "agent", branchId: "" })).toThrowError(
      expect.objectContaining({ code: "FORBIDDEN", message: "소속 지점이 없습니다." })
    );
    expect(() => resolveBranchScope(null)).toThrowError(
      expect.objectContaining({ code: "FORBIDDEN", message: "소속 지점이 없습니다." })
    );
  });

  it("(4) president / super_admin 은 scope: 'unassigned' 및 includeUnassigned 옵션을 지원한다", () => {
    const unassignedRes = resolveBranchScope({ role: "president" }, { scope: "unassigned" });
    expect(unassignedRes).toEqual({ kind: "unassigned" });
    const incRes = resolveBranchScope({ role: "super_admin" }, { includeUnassigned: true });
    expect(incRes).toEqual({ kind: "all", includeUnassigned: true });
  });

  it("(5) 비-president 가 scope: 'unassigned' 요청 시 FORBIDDEN 처리된다", () => {
    expect(() => resolveBranchScope({ role: "manager", branchId: "gangnam" }, { scope: "unassigned" })).toThrowError(
      expect.objectContaining({ code: "FORBIDDEN", message: "미배정 내역은 본사 관리자만 조회할 수 있습니다." })
    );
    expect(() => resolveBranchScope({ role: "agent", branchId: "gangnam" }, { scope: "unassigned" })).toThrowError(
      expect.objectContaining({ code: "FORBIDDEN", message: "미배정 내역은 본사 관리자만 조회할 수 있습니다." })
    );
  });
});

describe("leadAccessHelpers - toLeadListItem & assertLeadAccessById", () => {

  it("toLeadListItem: 화이트리스트 외 필드(portalUrl, newPortalToken, 임의필드 등) 키 자체가 없음", () => {
    const raw = {
      id: "lead-white-1", name: "홍길동", phone: "01012345678", email: "test@coway.test",
      status: "new", leadStage: "new", source: "web", branchId: "gangnam",
      assigneeId: "ag-1", assignedToUserId: "ag-1", assigneeName: "김상담",
      createdAt: new Date("2026-09-14T00:00:00Z"), updatedAt: new Date("2026-09-14T01:00:00Z"),
      slaDueAt: "2026-09-14T03:00:00Z", callbackAt: new Date("2026-09-14T04:00:00Z"),
      preferredAt: new Date("2026-09-14T05:00:00Z"), preferredTime: "14:00", preferredChannel: "phone",
      product: "coway-water", region: "서울", quoteSnapshot: { monthlyTotal: 39900 },
      deletionRequestedAt: new Date("2026-09-14T06:00:00Z"), reissueRequestedAt: new Date("2026-09-14T07:00:00Z"),
      cancelReason: "고객변심", cancelReasonDetail: "타사 선택",
      agent: { name: "coway-bot", version: "2.0", secret: "agent-leak" },
      lockedBy: { openId: "ag-1", name: "김상담", lockedAt: new Date("2026-09-14T01:00:00Z"), expiresAt: "2026-09-14T01:15:00Z" },
      portalUrl: "/partner/p/TOKEN", newPortalToken: "T2", portalToken: "secret-pt", confirmationToken: "secret-ct",
      ipHash: "hash123", beforeJson: { a: 1 }, values: { b: 2 }, 임의필드: "x",
    };
    const item = toLeadListItem(raw);
    const jsonStr = JSON.stringify(item);

    expect(jsonStr).not.toContain("TOKEN");
    expect(jsonStr).not.toContain("T2");
    expect(jsonStr).not.toContain("secret-pt");
    expect(jsonStr).not.toContain("secret-ct");
    expect(jsonStr).not.toContain("hash123");
    expect(jsonStr).not.toContain("agent-leak");
    expect(jsonStr).not.toContain("beforeJson");
    expect(jsonStr).not.toContain("values");
    expect(jsonStr).not.toContain("임의필드");
    expect(jsonStr).not.toContain('"x"');

    expect(item.id).toBe("lead-white-1");
    expect(item.name).toBe("홍길동");
    expect(item.phone).toBe("010-****-5678");
    expect(item.email).toBe("te**@coway.test");
    expect(item.assigneeName).toBe("김상담");
    expect(item.preferredTime).toBe("14:00");
    expect(item.quoteSnapshot).toEqual({ monthlyTotal: 39900 });
    expect(item.cancelReason).toBe("고객변심");
    expect(item.cancelReasonDetail).toBe("타사 선택");
    expect(item.agent).toEqual({ name: "coway-bot", version: "2.0" });
    expect(item.callbackAt).toBe("2026-09-14T04:00:00.000Z");
    expect(item.preferredAt).toBe("2026-09-14T05:00:00.000Z");
    expect(item.deletionRequestedAt).toBe("2026-09-14T06:00:00.000Z");
    expect(item.reissueRequestedAt).toBe("2026-09-14T07:00:00.000Z");
    expect(item.lockedBy).toEqual({ openId: "ag-1", expiresAt: "2026-09-14T01:15:00Z" });
    expect((item.lockedBy as any).name).toBeUndefined();
  });

  it("assertLeadAccessById: 미존재 상담이면 NOT_FOUND를 던진다", async () => {
    vi.spyOn(crmDb, "getConsultationRequestById").mockResolvedValue(null);
    await expect(assertLeadAccessById("missing-id", { role: "president" })).rejects.toThrow(
      TRPCError
    );
  });

  it("assertLeadAccessById: getConsultationRequestById 가 throw 하면 그대로 throw (빈 문서 반환 금지)", async () => {
    vi.spyOn(crmDb, "getConsultationRequestById").mockRejectedValue(
      new TypeError("Cannot read properties of undefined (reading 'get'): .get is not a function")
    );
    await expect(assertLeadAccessById("err-id", { role: "agent", branchId: "gangnam" })).rejects.toThrow(
      TypeError
    );
  });

  it("assertLeadAccess: 락 보유자 ≠ 담당자면 규칙6에 의해 FORBIDDEN 거부", () => {
    const actor = { role: "agent", openId: "op-holder", branchId: "gangnam" };
    const lead = {
      branchId: "gangnam",
      assigneeId: "op-actual-assignee",
      lockedBy: { openId: "op-holder" },
    };
    expect(() => assertLeadAccess(actor, lead)).toThrowError(
      expect.objectContaining({
        code: "FORBIDDEN",
        message: "다른 상담원에게 배정된 상담입니다.",
      })
    );
  });

  it("assertLeadAccess: assignedToUserId 만 있는 문서도 담당자로 정상 판정", () => {
    const actor = { role: "agent", openId: "op-assigned", branchId: "gangnam" };
    const leadMine = {
      branchId: "gangnam",
      assignedToUserId: "op-assigned",
    };
    expect(() => assertLeadAccess(actor, leadMine)).not.toThrow();

    const leadOther = {
      branchId: "gangnam",
      assignedToUserId: "op-other",
    };
    expect(() => assertLeadAccess(actor, leadOther)).toThrowError(
      expect.objectContaining({
        code: "FORBIDDEN",
        message: "다른 상담원에게 배정된 상담입니다.",
      })
    );
  });

  it("assertLeadAccess: assigneeId가 빈 문자열이고 assignedToUserId가 타인(op-2)이면 op-1 agent는 거부", () => {
    const actor = { role: "agent", openId: "op-1", branchId: "gangnam" };
    const lead = { branchId: "gangnam", assigneeId: "", assignedToUserId: "op-2" };
    expect(() => assertLeadAccess(actor, lead)).toThrowError(
      expect.objectContaining({
        code: "FORBIDDEN",
        message: "다른 상담원에게 배정된 상담입니다.",
      })
    );
  });

  it("leadAssigneeOf: assigneeId 우선, 빈값/null시 assignedToUserId 폴백 및 null 안전성", () => {
    expect(leadAssigneeOf({ assigneeId: "ag-1", assignedToUserId: "ag-2" })).toBe("ag-1");
    expect(leadAssigneeOf({ assigneeId: null, assignedToUserId: "ag-2" })).toBe("ag-2");
    expect(leadAssigneeOf({ assigneeId: "", assignedToUserId: "ag-2" })).toBe("ag-2");
    expect(leadAssigneeOf({ assignedToUserId: "ag-2" })).toBe("ag-2");
    expect(leadAssigneeOf({ assigneeId: "ag-1" })).toBe("ag-1");
    expect(leadAssigneeOf({ assigneeId: null, assignedToUserId: null })).toBeNull();
    expect(leadAssigneeOf({})).toBeNull();
    expect(leadAssigneeOf(null)).toBeNull();
    expect(leadAssigneeOf(undefined)).toBeNull();
  });
});

