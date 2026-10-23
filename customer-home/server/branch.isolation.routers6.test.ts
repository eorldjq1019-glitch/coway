import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers.js";
import type { TrpcContext } from "./_core/context.js";
import type { User } from "./db.js";

const allMockDocs = [
  { id: "lead-null", branchId: null, status: "new", name: "미배정고객1", updatedAt: new Date("2026-09-17T10:00:00Z") },
  { id: "lead-unassigned", branchId: "unassigned", status: "new", name: "미배정고객2", updatedAt: new Date("2026-09-17T09:00:00Z") },
  { id: "lead-gangnam", branchId: "gangnam", status: "new", name: "강남고객", updatedAt: new Date("2026-09-17T08:00:00Z") },
];

function createMockQuery(docs = allMockDocs) {
  let currentDocs = [...docs];
  const q: any = {
    where: vi.fn((field: string, op: string, val: any) => {
      if (field === "branchId" && op === "==") {
        currentDocs = currentDocs.filter((d) => d.branchId === val);
      }
      return q;
    }),
    orderBy: vi.fn(() => q),
    limit: vi.fn(() => q),
    get: vi.fn(async () => ({
      docs: currentDocs.map((d) => ({ id: d.id, data: () => d })),
      size: currentDocs.length,
      empty: currentDocs.length === 0,
    })),
    count: vi.fn(() => ({ get: vi.fn(async () => ({ data: () => ({ count: currentDocs.length }) })) })),
  };
  return q;
}

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => createMockQuery()),
    runTransaction: vi.fn(),
  },
}));

vi.mock("./db.js", () => ({
  createAuditLog: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./db/roleMenuPerms.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db/roleMenuPerms.js")>();
  const { defaultGrants } = await import("../shared/roleMenuPerms.js");
  return { ...actual, getRoleMenuGrants: async () => ({ grants: defaultGrants(), version: 0, degraded: false }) };
});


function callerFor(user: User) {
  return appRouter.createCaller({
    user,
    req: { headers: {} } as any,
    res: {} as any,
  } as TrpcContext);
}

describe("COWAY-FIX-A1-10: 미배정 지점(scope: 'unassigned') 격리 및 인박스 노출 테스트", () => {
  const president = { id: "u-pres", openId: "op-pres", role: "president" } as User;
  const superAdmin = { id: "u-sa", openId: "op-sa", role: "super_admin" } as User;
  const manager = { id: "u-mgr", openId: "op-mgr", role: "manager", branchId: "gangnam" } as User;
  const agent = { id: "u-ag", openId: "op-ag", role: "agent", branchId: "gangnam" } as User;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("1. president scope:'unassigned' 조회 시 두 형태(branchId: null / 'unassigned') 리드가 모두 노출된다", async () => {
    const res = await callerFor(president).leadInbox.list({ scope: "unassigned" });
    const ids = res.items.map((i) => i.id);
    expect(ids).toContain("lead-null");
    expect(ids).toContain("lead-unassigned");
    expect(ids).not.toContain("lead-gangnam");
    expect(res.items.length).toBe(2);
  });

  it("2. super_admin scope:'unassigned' 조회 시 동일하게 두 형태 리드가 모두 노출된다", async () => {
    const res = await callerFor(superAdmin).leadInbox.list({ scope: "unassigned" });
    const ids = res.items.map((i) => i.id);
    expect(ids).toContain("lead-null");
    expect(ids).toContain("lead-unassigned");
    expect(ids).not.toContain("lead-gangnam");
  });

  it("3. manager 또는 agent 가 scope:'unassigned' 조회 시 FORBIDDEN 예외가 발생한다", async () => {
    await expect(callerFor(manager).leadInbox.list({ scope: "unassigned" })).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: "미배정 내역은 본사 관리자만 조회할 수 있습니다.",
    });

    await expect(callerFor(agent).leadInbox.list({ scope: "unassigned" })).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: "미배정 내역은 본사 관리자만 조회할 수 있습니다.",
    });
  });

  it("4. 일반 지점 매니저의 기본 인박스 조회 시 미배정 리드가 섞이지 않고 해당 지점 건만 반환된다", async () => {
    const res = await callerFor(manager).leadInbox.list({});
    const ids = res.items.map((i) => i.id);
    expect(ids).toContain("lead-gangnam");
    expect(ids).not.toContain("lead-null");
    expect(ids).not.toContain("lead-unassigned");
    expect(res.items.length).toBe(1);
  });
});
