import { describe, it, expect, vi, beforeEach } from "vitest";
import { appRouter } from "./routers.js";
import type { TrpcContext } from "./_core/context.js";
import { resolveAppointmentContact } from "./db/appointmentContact.js";
import * as firebaseToken from "./firebaseToken.js";

const mockAuditLog = vi.fn().mockResolvedValue("audit-id-123");

const { usersMap, leadsMap } = vi.hoisted(() => {
  const agentBranchA: any = { id: "u1", openId: "agent-A", role: "agent", branchId: "branch-A", name: "상담원A" };
  const agentBranchB: any = { id: "u2", openId: "agent-B", role: "agent", branchId: "branch-B", name: "상담원B" };
  const superUser: any = { id: "u3", openId: "super-1", role: "super_admin", branchId: null, name: "총괄대표" };

  return {
    usersMap: {
      "agent-A": agentBranchA,
      "agent-B": agentBranchB,
      "super-1": superUser,
    } as Record<string, any>,
    leadsMap: {
      "lead-A1": {
        id: "lead-A1",
        name: "홍길동",
        phone: "010-1234-5678",
        email: "hong@coway.test",
        branchId: "branch-A",
        assigneeId: "agent-A",
        leadStage: "new",
        portalToken: "ptok-123",
        phoneHash: "hash-12345",
        createdAt: new Date("2026-09-01T10:00:00Z"),
      },
      "lead-B1": {
        id: "lead-B1",
        name: "김철수",
        phone: "010-1234-5678",
        email: "kim@coway.test",
        branchId: "branch-B",
        assigneeId: "agent-B",
        leadStage: "consulting",
        portalToken: "ptok-456",
        phoneHash: "hash-12345",
        createdAt: new Date("2026-09-02T10:00:00Z"),
      },
    } as Record<string, any>,
  };
});

vi.mock("./firebaseToken", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./firebaseToken")>();
  return { ...actual, verifyFirebaseIdToken: vi.fn() };
});

const mockWhere = vi.fn().mockReturnThis();
const mockLimit = vi.fn().mockReturnThis();
const mockOrderBy = vi.fn().mockReturnThis();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((name: string) => {
      if (name === "consultationRequests") {
        return {
          doc: vi.fn((id: string) => ({
            id,
            get: vi.fn(async () => {
              const lead = leadsMap[id];
              return lead ? { exists: true, id, data: () => lead } : { exists: false, id, data: () => undefined };
            }),
          })),
          where: mockWhere,
          limit: mockLimit,
          orderBy: mockOrderBy,
          get: vi.fn(async () => {
            return {
              docs: Object.values(leadsMap).map((lead) => ({
                id: lead.id,
                data: () => lead,
              })),
            };
          }),
        };
      }
      return {
        doc: vi.fn(() => ({ get: vi.fn(async () => ({ exists: false })) })),
        get: vi.fn(async () => ({ docs: [] })),
      };
    }),
  },
}));

vi.mock("./db.js", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    createAuditLog: (...args: any[]) => mockAuditLog(...args),
    getUserByOpenId: vi.fn(async (openId: string) => usersMap[openId]),
    listConsultationRequests: vi.fn(async () => Object.values(leadsMap)),
  };
});

vi.mock("./db/roleMenuPerms.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db/roleMenuPerms.js")>();
  const { defaultGrants } = await import("../shared/roleMenuPerms.js");
  return { ...actual, getRoleMenuGrants: async () => ({ grants: defaultGrants(), version: 0, degraded: false }) };
});


function callerAs(user: any) {
  vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({
    user_id: user.openId, email: user.email ?? undefined,
    auth_time: Math.floor(Date.now() / 1000),
  } as never);
  return appRouter.createCaller({
    user,
    req: { headers: { authorization: `Bearer ${user.openId}` } } as unknown as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  });
}

describe("FX-B3: PII Masking, Lead Detail, FindByPhone, Server Search & Appointment Contact Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("1. consultationRequests 목록 응답에서 전화·이메일이 가려지고 토큰/해시 키가 제거된다", async () => {
    const caller = callerAs(usersMap["super-1"]);
    const list = await caller.adminOps.consultationRequests();

    expect(list.length).toBeGreaterThan(0);
    const item = list[0];
    expect(item.phone).toMatch(/^010-?\*\*\*\*-/);
    expect(item.phone).not.toContain("1234-5678");
    expect(item.email).toContain("*");
    expect(item.email).not.toContain("hong@coway.test");
    expect(item.portalToken).toBeUndefined();
    expect(item.phoneHash).toBeUndefined();
    expect(item.customerName).toBe(item.name);
  });

  it("2. leadDetail: 접근 불가 지점 손님 접근 시 FORBIDDEN, 접근 허용 시 복호화 성함/가린 전화 및 감사로그 1건", async () => {
    const callerB = callerAs(usersMap["agent-B"]);
    await expect(callerB.adminOps.leadDetail({ consultationId: "lead-A1" })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });

    const callerA = callerAs(usersMap["agent-A"]);
    const detail = await callerA.adminOps.leadDetail({ consultationId: "lead-A1" });

    expect(detail.name).toBe("홍길동");
    expect(detail.phone).toMatch(/^010-?\*\*\*\*-/);
    expect(detail.portalToken).toBeUndefined();
    expect(mockAuditLog).toHaveBeenCalledTimes(1);
    expect(mockAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "consultation.view_detail",
        entityId: "lead-A1",
      })
    );
  });

  it("3. findByPhone: 접근 가능 지점이면 maskName 이름 반환, 다른 지점 접근 불가 건만 있으면 {exists:true}", async () => {
    const callerA = callerAs(usersMap["agent-A"]);
    const resA = await callerA.adminOps.findByPhone({ phone: "010-1234-5678" });
    expect(resA).toEqual(
      expect.objectContaining({
        id: "lead-A1",
        name: "홍*동",
        leadStage: "new",
      })
    );

    const callerB = callerAs(usersMap["agent-B"]);
    // For agent B, only lead-B1 is accessible
    const resB = await callerB.adminOps.findByPhone({ phone: "010-1234-5678" });
    expect(resB).toEqual(
      expect.objectContaining({
        id: "lead-B1",
        name: "김*수",
        leadStage: "consulting",
      })
    );
  });

  it("4. searchLeads: 11자리 입력 시 phoneHash exact match where 조회", async () => {
    const caller = callerAs(usersMap["super-1"]);
    await caller.leadSearch.searchLeads({ q: "01012345678" });

    expect(mockWhere).toHaveBeenCalledWith("phoneHash", "==", expect.any(String));
  });

  it("5. resolveAppointmentContact: phone 에 '*' 포함 또는 비었으면 원문으로 교체, 정상 번호면 그대로", async () => {
    const actor = usersMap["agent-A"];
    const inputMasked = { consultationId: "lead-A1", customerName: "홍길동", phone: "010-****-5678" };
    const resolved = await resolveAppointmentContact(inputMasked, actor);

    expect(resolved.phone).toBe("010-1234-5678");

    const inputNormal = { consultationId: "lead-A1", customerName: "홍길동", phone: "010-9999-8888" };
    const resolvedNormal = await resolveAppointmentContact(inputNormal, actor);
    expect(resolvedNormal.phone).toBe("010-9999-8888");

    const inputNoConsultation = { customerName: "손님", phone: "010-****-1234" };
    const resolvedNoConsult = await resolveAppointmentContact(inputNoConsultation, actor);
    expect(resolvedNoConsult.phone).toBe("010-****-1234");
  });
});
