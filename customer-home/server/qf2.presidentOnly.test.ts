import { describe, expect, it, vi } from "vitest";
import { marketingConsentsRouter } from "./routers/marketingConsents.js";
import { adminOpsRouter } from "./routers/adminOps.js";

vi.mock("./_core/firestore.js", () => {
  const dummyDoc = {
    id: "lead-test-1",
    data: () => ({
      id: "lead-test-1",
      marketingConsentAt: new Date().toISOString(),
      name: "테스트고객",
      phone: "010-1234-5678",
      branchId: "branch-test",
    }),
  };
  const dummyQuery: any = {
    where: vi.fn(() => dummyQuery),
    orderBy: vi.fn(() => dummyQuery),
    limit: vi.fn(() => dummyQuery),
    get: vi.fn(async () => ({ docs: [dummyDoc] })),
    doc: vi.fn(() => ({
      id: "doc-mock",
      get: vi.fn(async () => ({ exists: true, data: () => dummyDoc.data() })),
      update: vi.fn(async () => ({})),
      set: vi.fn(async () => ({})),
    })),
  };
  return {
    firestore: {
      collection: vi.fn(() => dummyQuery),
      runTransaction: vi.fn(async (fn: any) => fn({ update: vi.fn(), create: vi.fn() })),
    },
  };
});

vi.mock("./db.js", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    createAuditLog: vi.fn(async () => "audit-1"),
    listScheduledPublications: vi.fn(async () => []),
    getScheduledPublicationByTaskUid: vi.fn(async () => ({
      taskUid: "task-1",
      sceneId: "scene-1",
      status: "scheduled",
    })),
    updateScheduledPublicationStatus: vi.fn(async () => true),
    listOrganizationUnits: vi.fn(async () => [
      { id: "org-1", name: "본사", unitType: "headquarters", code: "HQ", active: 1 },
    ]),
  };
});

vi.mock("./leadAccessHelpers.js", () => ({
  assertLeadAccessById: vi.fn(async () => ({
    id: "lead-test-1",
    branchId: "branch-test",
    name: "테스트고객",
    phone: "010-1234-5678",
  })),
  checkLeadAccess: vi.fn(() => true),
  leadAssigneeOf: vi.fn(() => null),
}));

vi.mock("./rateLimit.js", () => ({
  assertRateLimit: vi.fn(async () => {}),
  resetRateLimitForTests: vi.fn(),
}));

function makeCtx(role: string, branchId = "branch-test") {
  return {
    user: { openId: `user-${role}`, role, branchId } as any,
    req: { headers: {}, ip: "127.0.0.1" } as any,
    res: {} as any,
  };
}

describe("QF2: 운영·설정 대표 전용 권한 검증 테스트", () => {
  const mktCaller = (role: string) => marketingConsentsRouter.createCaller(makeCtx(role));
  const opsCaller = (role: string) => adminOpsRouter.createCaller(makeCtx(role));

  it("1-1. marketingConsents.list: manager 호출 시 FORBIDDEN", async () => {
    await expect(mktCaller("manager").list({})).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("1-2. marketingConsents.list: branch_manager 호출 시 FORBIDDEN", async () => {
    await expect(mktCaller("branch_manager").list({})).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("1-3. marketingConsents.list: president 호출 시 통과", async () => {
    const res = await mktCaller("president").list({});
    expect(res).toBeDefined();
    expect(Array.isArray(res.items)).toBe(true);
  });

  it("2-1. marketingConsents.optOut: manager 호출 시 FORBIDDEN", async () => {
    await expect(mktCaller("manager").optOut({ id: "lead-test-1", reason: "철회 요청" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("2-2. marketingConsents.optOut: branch_manager 호출 시 FORBIDDEN", async () => {
    await expect(mktCaller("branch_manager").optOut({ id: "lead-test-1", reason: "철회 요청" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("2-3. marketingConsents.optOut: president 호출 시 통과", async () => {
    const res = await mktCaller("president").optOut({ id: "lead-test-1", reason: "철회 요청" });
    expect(res.success).toBe(true);
  });

  it("3-1. adminOps.scheduledPublications: manager 호출 시 FORBIDDEN", async () => {
    await expect(opsCaller("manager").scheduledPublications()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("3-2. adminOps.scheduledPublications: branch_manager 호출 시 FORBIDDEN", async () => {
    await expect(opsCaller("branch_manager").scheduledPublications()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("3-3. adminOps.scheduledPublications: president 호출 시 통과", async () => {
    const res = await opsCaller("president").scheduledPublications();
    expect(res).toBeDefined();
    expect(Array.isArray(res)).toBe(true);
  });

  it("4-1. adminOps.cancelScheduledPublication: manager 호출 시 FORBIDDEN", async () => {
    await expect(opsCaller("manager").cancelScheduledPublication({ taskUid: "task-1" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("4-2. adminOps.cancelScheduledPublication: branch_manager 호출 시 FORBIDDEN", async () => {
    await expect(opsCaller("branch_manager").cancelScheduledPublication({ taskUid: "task-1" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("4-3. adminOps.cancelScheduledPublication: president 호출 시 통과", async () => {
    const res = await opsCaller("president").cancelScheduledPublication({ taskUid: "task-1" });
    expect(res.success).toBe(true);
  });

  it("5. 회귀 방지: 공용 adminOps.organizationUnits 는 manager 도 통과", async () => {
    const resMgr = await opsCaller("manager").organizationUnits();
    expect(resMgr).toBeDefined();
    expect(Array.isArray(resMgr)).toBe(true);
    expect(resMgr.length).toBeGreaterThan(0);

    const resBm = await opsCaller("branch_manager").organizationUnits();
    expect(resBm).toBeDefined();

    const resPres = await opsCaller("president").organizationUnits();
    expect(resPres).toBeDefined();
  });
});
