import { describe, it, expect, vi, beforeEach } from "vitest";
import { appRouter } from "./routers.js";
import type { TrpcContext } from "./_core/context.js";
import * as adminDb from "./db/admin.js";
import * as firebaseToken from "./firebaseToken.js";

const mockAuditLog = vi.fn().mockResolvedValue("audit-id-123");
const mockSet = vi.fn().mockResolvedValue(undefined);
const mockGetDoc = vi.fn();
const mockCollectionGet = vi.fn();

const { usersMap } = vi.hoisted(() => {
  const agentUser: any = { id: "u1", openId: "agent-1", role: "agent", branchId: "branch-A", name: "상담원1" };
  const managerUserA: any = { id: "u2", openId: "mgr-A", role: "manager", branchId: "branch-A", name: "지점장A" };
  const superUser: any = { id: "u3", openId: "super-1", role: "super_admin", branchId: null, name: "총괄대표" };
  return {
    usersMap: {
      "agent-1": agentUser,
      "mgr-A": managerUserA,
      "super-1": superUser,
    } as Record<string, any>,
  };
});

vi.mock("./firebaseToken", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./firebaseToken")>();
  return { ...actual, verifyFirebaseIdToken: vi.fn() };
});

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    batch: () => ({
      set: mockSet,
      update: vi.fn(),
      delete: vi.fn(),
      commit: vi.fn(async () => undefined),
    }),
    collection: vi.fn((name: string) => {
      if (name === "consultationRequests") {
        return {
          doc: vi.fn((id: string) => ({
            id,
            get: mockGetDoc,
            set: mockSet,
          })),
          where: vi.fn().mockReturnThis(),
          limit: vi.fn().mockReturnThis(),
          get: mockCollectionGet,
        };
      }
      return {
        doc: vi.fn(() => ({
          collection: vi.fn(() => ({
            add: vi.fn().mockResolvedValue({ id: "filter-1" }),
            orderBy: vi.fn().mockReturnThis(),
            limit: vi.fn().mockReturnThis(),
            get: vi.fn().mockResolvedValue({ docs: [] }),
            doc: vi.fn(() => ({ delete: vi.fn().mockResolvedValue(undefined) })),
          })),
        })),
        add: vi.fn().mockResolvedValue({ id: "saved-1" }),
      };
    }),
    runTransaction: vi.fn(async (fn: any) => {
      const tx = {
        get: vi.fn(async (docRef: any) => mockGetDoc(docRef)),
        getAll: vi.fn(async (...refs: any[]) => Promise.all(refs.map((r) => mockGetDoc(r)))),
        update: vi.fn((docRef: any, data: any) => mockSet(docRef, data)),
      };
      return await fn(tx);
    }),
  },
}));

vi.mock("./db.js", () => ({
  createAuditLog: (...args: any[]) => mockAuditLog(...args),
  getUserByOpenId: vi.fn(async (openId: string) => usersMap[openId]),
  upsertUser: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./db/roleMenuPerms.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db/roleMenuPerms.js")>();
  const { defaultGrants } = await import("../shared/roleMenuPerms.js");
  return { ...actual, getRoleMenuGrants: async () => ({ grants: defaultGrants(), version: 0, degraded: false }) };
});


function makeContext(token: string): TrpcContext {
  return {
    user: null,
    req: { headers: { authorization: `Bearer ${token}` } } as unknown as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("M6: Lead Search, Branch Scope & Bulk Update Security Tests", () => {
  function callerAs(user: any) {
    vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({
      user_id: user.openId, email: user.email ?? undefined,
      auth_time: Math.floor(Date.now() / 1000),
    } as never);
    return appRouter.createCaller(makeContext(user.openId));
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("1. 정규화 전화번호(010-1234-5678 -> 01012345678)로 검색 시 정확히 일치하는 리드 반환", async () => {
    mockCollectionGet.mockResolvedValueOnce({
      docs: [
        {
          id: "lead-1",
          data: () => ({ name: "홍길동", phone: "010-1234-5678", branchId: "branch-A", assigneeId: "agent-1", leadStage: "new", createdAt: new Date() }),
        },
        {
          id: "lead-2",
          data: () => ({ name: "김철수", phone: "010-9876-5432", branchId: "branch-A", assigneeId: "agent-1", leadStage: "new", createdAt: new Date() }),
        },
      ],
    });

    const caller = callerAs(usersMap["agent-1"]);
    const results = await caller.leadSearch.searchLeads({
      q: "01012345678",
    });

    expect(results.items.length).toBe(1);
    expect(results.items[0].id).toBe("lead-1");
    expect(results.items[0].name).toBe("홍길동");
  });

  it("2. 지점 스코프 격리: 지점 매니저는 본인 지점(branch-A) 리드만 검색 가능", async () => {
    mockCollectionGet.mockResolvedValueOnce({
      docs: [
        {
          id: "lead-A1",
          data: () => ({ name: "지점A고객", branchId: "branch-A", leadStage: "consulting", createdAt: new Date() }),
        },
      ],
    });

    const caller = callerAs(usersMap["mgr-A"]);
    const results = await caller.leadSearch.searchLeads({
      status: ["consulting"],
    });

    expect(results.items.length).toBe(1);
    expect(results.items[0].id).toBe("lead-A1");
  });

  it("3. 매니저 일괄 수정(bulkUpdate) 시 대상 리드 갱신 및 WORM 감사로그 전건 발행 검증", async () => {
    mockGetDoc.mockResolvedValue({
      exists: true,
      data: () => ({
        branchId: "branch-A",
        leadStage: "new",
        tags: ["신규인입"],
      }),
    });

    const caller = callerAs(usersMap["mgr-A"]);
    const result = await caller.leadSearch.bulkUpdate({
      ids: ["lead-101", "lead-102", "lead-103"],
      assigneeId: "agent-1",
      status: "contacted",
      tags: ["우선상담"],
    });

    expect(result.success).toBe(true);
    expect(result.updatedCount).toBe(3);
    expect(mockSet).toHaveBeenCalledTimes(3);
    expect(mockAuditLog).toHaveBeenCalledTimes(3);
    expect(mockAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "consultation.bulk_update",
        actorId: "mgr-A",
      })
    );
  });

  it("4. ['정상', 'cancelled'] bulkUpdate 시 CONFLICT 발생, update 0건, 감사 0건 (원자적 롤백)", async () => {
    mockGetDoc.mockImplementation(async (ref: any) => {
      if (ref?.id === "lead-normal") {
        return { exists: true, data: () => ({ branchId: "branch-A", status: "new" }) };
      }
      return { exists: true, data: () => ({ branchId: "branch-A", status: "cancelled" }) };
    });
    const caller = callerAs(usersMap["mgr-A"]);
    await expect(
      caller.leadSearch.bulkUpdate({ ids: ["lead-normal", "lead-cancelled"], status: "contacted" })
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(mockSet).not.toHaveBeenCalled();
    expect(mockAuditLog).not.toHaveBeenCalled();
  });

  it("5. 존재하지 않는 id 포함 시 updatedCount 미증가", async () => {
    mockGetDoc
      .mockResolvedValueOnce({ exists: true, data: () => ({ branchId: "branch-A" }) })
      .mockResolvedValueOnce({ exists: false, data: () => ({}) });
    const caller = callerAs(usersMap["mgr-A"]);
    const res = await caller.leadSearch.bulkUpdate({ ids: ["non-existent"], status: "contacted" });
    expect(res.updatedCount).toBe(0);
    expect(mockAuditLog).not.toHaveBeenCalled();
  });
});
