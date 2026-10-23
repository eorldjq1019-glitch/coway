import { describe, expect, it, vi, beforeEach } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import type { TrpcContext } from "./_core/context.js";
import type { User } from "./db.js";
import * as db from "./db.js";
import * as firebaseToken from "./firebaseToken.js";
import { listConsultationRequests } from "./db/crm.js";
import { appRouter } from "./routers.js";

interface MockLeadDoc {
  id: string;
  branchId: string | null;
  assigneeId?: string | null;
  assignedToUserId?: string | null;
  leadStage?: string;
  slaDueAt?: Timestamp;
  createdAt: Timestamp;
  customerName?: string;
  name?: string;
  phone?: string;
  priority?: "urgent" | "high" | "normal" | "low";
}

let allSeedDocs: MockLeadDoc[] = [];
let queryCalls: Array<{ wheres: Array<[string, string, any]>; limit?: number }> = [];

vi.mock("./firebaseToken", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./firebaseToken.js")>();
  return { ...actual, verifyFirebaseIdToken: vi.fn() };
});

vi.mock("./db/slaConfig.js", () => ({ getSlaMinutes: async () => 240, slaMinutesFrom: () => 240 }));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => {
      const wheres: Array<[string, string, any]> = [];
      let limitCount: number | undefined;
      const q: any = {
        where: vi.fn((f: string, op: string, v: any) => {
          wheres.push([f, op, v]);
          return q;
        }),
        orderBy: vi.fn(() => q),
        limit: vi.fn((n: number) => {
          limitCount = n;
          return q;
        }),
        get: vi.fn(async () => {
          queryCalls.push({ wheres: [...wheres], limit: limitCount });
          let filtered = [...allSeedDocs];
          for (const [f, op, v] of wheres) {
            filtered = filtered.filter((d: any) => {
              const val = d[f];
              if (op === "==") return val === v;
              if (op === "<=") {
                const vt = v instanceof Timestamp ? v.toMillis() : new Date(v).getTime();
                const dt = val instanceof Timestamp ? val.toMillis() : new Date(val).getTime();
                return dt <= vt;
              }
              return true;
            });
          }
          filtered.sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis());
          if (limitCount !== undefined) filtered = filtered.slice(0, limitCount);
          return {
            docs: filtered.map((d) => ({
              id: d.id,
              data: () => d,
            })),
          };
        }),
      };
      return q;
    }),
  },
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

describe("PL-B2b-1: 고객 목록 지점 조건 쿼리화 및 라우터 스코프 강제", () => {
  const managerUser: User & { branchId?: string } = {
    id: "user-mgr-my",
    openId: "open-mgr-my",
    email: "mgr@coway.test",
    role: "manager",
    branchId: "my-branch",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  const agentUser: User & { branchId?: string } = {
    id: "user-agent-1",
    openId: "open-agent-1",
    email: "agent1@coway.test",
    role: "agent",
    branchId: "my-branch",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  const noBranchAgent: User & { branchId?: string | null } = {
    id: "user-agent-nobranch",
    openId: "open-agent-nobranch",
    email: "nobranch@coway.test",
    role: "agent",
    branchId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  function callerFor(user: User) {
    vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({
      user_id: user.openId,
      email: user.email ?? undefined,
      auth_time: Math.floor(Date.now() / 1000),
    } as never);
    return appRouter.createCaller(makeContext(user.openId));
  }

  beforeEach(() => {
    vi.clearAllMocks();
    queryCalls = [];
    allSeedDocs = [];

    // 타 지점 400건 (최신)
    for (let i = 0; i < 400; i++) {
      allSeedDocs.push({
        id: `other-${i}`,
        branchId: "other-branch",
        leadStage: "new",
        priority: "normal",
        createdAt: Timestamp.fromMillis(1_700_000_000_000 + i * 1000),
      });
    }

    // 자기 지점 5건 (400건보다 오래됨)
    allSeedDocs.push(
      { id: "my-1", branchId: "my-branch", assigneeId: "open-agent-1", leadStage: "new", priority: "normal", createdAt: Timestamp.fromMillis(1_600_000_000_000) },
      { id: "my-2", branchId: "my-branch", assigneeId: "open-agent-1", leadStage: "new", priority: "normal", createdAt: Timestamp.fromMillis(1_600_000_001_000) },
      { id: "my-3", branchId: "my-branch", assigneeId: null, leadStage: "new", priority: "normal", createdAt: Timestamp.fromMillis(1_600_000_002_000) },
      { id: "my-4", branchId: "my-branch", assigneeId: "other-agent", leadStage: "new", priority: "normal", createdAt: Timestamp.fromMillis(1_600_000_003_000) },
      { id: "my-5", branchId: "my-branch", assigneeId: "other-agent", leadStage: "new", priority: "normal", createdAt: Timestamp.fromMillis(1_600_000_004_000) }
    );

    vi.spyOn(db, "getUserByOpenId").mockImplementation(async (openId) => {
      if (openId === managerUser.openId) return managerUser as User;
      if (openId === agentUser.openId) return agentUser as User;
      if (openId === noBranchAgent.openId) return noBranchAgent as User;
      return null;
    });
  });

  it("1. 타 지점 400건 + 자기 지점 5건(오래됨) 시드 시 manager 결과에 자기 지점 5건이 모두 조회된다", async () => {
    const leads = await callerFor(managerUser as User).adminOps.consultationRequests();
    expect(leads.length).toBe(5);
    expect(leads.map((l: any) => l.id).sort()).toEqual(["my-1", "my-2", "my-3", "my-4", "my-5"]);
  });

  it("2. agent는 자기 지점 5건 중 미배정(1건) + 본인 배정(2건) 총 3건만 조회된다", async () => {
    const leads = await callerFor(agentUser as User).adminOps.consultationRequests();
    expect(leads.length).toBe(3);
    expect(leads.map((l: any) => l.id).sort()).toEqual(["my-1", "my-2", "my-3"]);
  });

  it("3. 조합 판정: branchId 단독·branchId+assigneeId 는 where 있음, stage·overdueOnly 는 where 없음", async () => {
    queryCalls = [];
    await listConsultationRequests({ branchId: "my-branch" } as any);
    expect(queryCalls[0].wheres).toContainEqual(["branchId", "==", "my-branch"]);

    queryCalls = [];
    await listConsultationRequests({ branchId: "my-branch", assigneeId: "open-agent-1" } as any);
    expect(queryCalls[0].wheres).toContainEqual(["branchId", "==", "my-branch"]);
    expect(queryCalls[0].wheres).toContainEqual(["assigneeId", "==", "open-agent-1"]);

    queryCalls = [];
    await listConsultationRequests({ branchId: "my-branch", stage: "new" } as any);
    expect(queryCalls[0].wheres.some(([f]) => f === "branchId")).toBe(false);
    expect(queryCalls[0].wheres).toContainEqual(["leadStage", "==", "new"]);

    queryCalls = [];
    await listConsultationRequests({ branchId: "my-branch", overdueOnly: true } as any);
    expect(queryCalls[0].wheres.some(([f]) => f === "branchId")).toBe(false);
    expect(queryCalls[0].wheres.some(([f, op]) => f === "slaDueAt" && op === "<=")).toBe(true);
  });

  it("4. 비마스터가 입력에 타 지점 branchId를 전달해도 쿼리엔 자기 지점으로 덮어쓰고 결과에 타 지점 0건", async () => {
    queryCalls = [];
    const leads = await callerFor(agentUser as User).adminOps.consultationRequests({
      branchId: "other-branch",
    } as any);

    expect(queryCalls[0].wheres).toContainEqual(["branchId", "==", "my-branch"]);
    expect(leads.every((l: any) => l.branchId === "my-branch")).toBe(true);
  });

  it("5. 지점 없는 비마스터는 where('branchId') 없이 기존 동작", async () => {
    queryCalls = [];
    await callerFor(noBranchAgent as User).adminOps.consultationRequests();
    expect(queryCalls[0].wheres.some(([f]) => f === "branchId")).toBe(false);
  });

  it("6. 타 지점 행이 섞인 목 응답에도 라우터가 거른다 (3중 방어)", async () => {
    // 3중 방어: 만약 firestore 목이 타 지점 데이터를 돌려주더라도 canAccessLead가 걸러내야 함
    allSeedDocs = [
      { id: "my-1", branchId: "my-branch", assigneeId: "open-agent-1", leadStage: "new", priority: "normal", createdAt: Timestamp.fromMillis(1_600_000_000_000) },
      { id: "leak-1", branchId: "other-branch", assigneeId: "open-agent-1", leadStage: "new", priority: "normal", createdAt: Timestamp.fromMillis(1_600_000_001_000) },
    ];
    const leads = await callerFor(agentUser as User).adminOps.consultationRequests();
    expect(leads.map((l: any) => l.id)).toEqual(["my-1"]);
  });
});
