import { describe, it, expect, vi, beforeEach } from "vitest";
import { router } from "./_core/trpc.js";
import { attendanceRouter } from "./routers/attendance.js";
import { adminRouter } from "./routers/admin.js";
import { adminOpsRouter } from "./routers/adminOps.js";
import { systemConfigsRouter } from "./routers/systemConfigs.js";

// Mock attendance DB functions
let mockAttendanceUsers: any[] = [];
vi.mock("./db/attendance.js", () => ({
  setAgentWorkStatus: vi.fn(async (openId: string, branchId: string, workStatus: string) => ({
    openId, branchId, workStatus, updatedAt: new Date(),
  })),
  getAgentTodayAttendance: vi.fn(async () => null),
  listOnDutyAgents: vi.fn(async (branchId?: string) => {
    if (!branchId || branchId === "all") return mockAttendanceUsers;
    return mockAttendanceUsers.filter((u) => u.branchId === branchId);
  }),
}));

// Mock admin users DB
const mockUserDb = new Map<string, any>();

// Mock firestore for mergeDuplicateUsers and admin operations
vi.mock("./_core/firestore.js", () => {
  const makeDoc = (id: string) => {
    const data = mockUserDb.get(id);
    const snap = { exists: Boolean(data), data: () => data || {}, id };
    return { id, ref: { id, update: vi.fn(async () => {}), delete: vi.fn(async () => {}), get: vi.fn(async () => snap) }, ...snap, update: vi.fn(async () => {}), delete: vi.fn(async () => {}), get: vi.fn(async () => snap) };
  };
  const mockWhere = (name: string, field: string, val: any) => ({
    get: vi.fn(async () => (name === "users" && field === "openId" && mockUserDb.has(val) ? { empty: false, docs: [makeDoc(val)] } : { empty: true, docs: [] })),
    limit: vi.fn(() => ({ get: vi.fn(async () => (name === "users" && field === "openId" && mockUserDb.has(val) ? { empty: false, docs: [makeDoc(val)] } : { empty: true, docs: [] })) })),
  });
  return {
    firestore: {
      collection: vi.fn((name: string) => ({
        where: vi.fn((field: string, _op: string, val: any) => mockWhere(name, field, val)),
        doc: vi.fn((id: string) => makeDoc(id)),
        limit: vi.fn(() => ({ get: vi.fn(async () => ({ empty: true, docs: [] })) })),
      })),
      batch: vi.fn(() => ({ update: vi.fn(), commit: vi.fn(async () => {}) })),
    },
  };
});

vi.mock("./db/admin.users.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db/admin.users.js")>();
  return {
    ...actual,
    createAuditLog: vi.fn(async () => {}),
    bumpSessionVersion: vi.fn(async () => 2),
    upsertUser: vi.fn(async () => {}),
    listUsers: vi.fn(async () => []),
    listAssignees: vi.fn(async () => []),
    updateUserRole: vi.fn(async () => {}),
    countUserActivity: vi.fn(async () => 0),
  };
});

// Mock system config DB
const mockConfigDb = new Map<string, any>();
vi.mock("./db/admin.systemConfig.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db/admin.systemConfig.js")>();
  return {
    ...actual,
    getSystemConfig: vi.fn(async (k: string) => mockConfigDb.get(k) || null),
    setSystemConfig: vi.fn(async (input: any) => {
      const isSec = actual.isServerSecretKey(input.key, input.isSecret) ? 1 : 0;
      mockConfigDb.set(input.key, { key: input.key, valueJson: input.valueJson, isSecret: isSec });
      return { key: input.key, valueJson: input.valueJson, isSecret: isSec };
    }),
    listPublicSystemConfigs: vi.fn(async () => {
      return Array.from(mockConfigDb.values())
        .filter((c) => c.isSecret === 0 && !actual.isServerSecretKey(c.key))
        .map((c) => ({ key: c.key, valueJson: c.valueJson }));
    }),
  };
});

import { isServerSecretKey } from "./db/admin.systemConfig.js";

const testAppRouter = router({
  attendance: attendanceRouter,
  admin: adminRouter,
  adminOps: adminOpsRouter,
  systemConfigs: systemConfigsRouter,
});

describe("COWAY-FIX-B (2,4,5,6) Scope & Permission Protections", () => {
  beforeEach(() => {
    mockAttendanceUsers = [
      { openId: "agent-a", name: "A사원", branchId: "branch-A", workStatus: "on_duty" },
      { openId: "agent-b", name: "B사원", branchId: "branch-B", workStatus: "on_duty" },
    ];
    mockUserDb.clear();
    mockConfigDb.clear();
  });

  it("(2) A지점 branch_manager가 listAgentsWithStatus 호출 시 타 지점 요청해도 본인 지점만 반환", async () => {
    const caller = testAppRouter.createCaller({
      user: { openId: "bm-a", role: "branch_manager", branchId: "branch-A" },
    } as any);

    const resB = await caller.attendance.listAgentsWithStatus({ branchId: "branch-B" });
    expect(resB).toHaveLength(1);
    expect(resB[0].branchId).toBe("branch-A");

    const resAll = await caller.attendance.listAgentsWithStatus({ branchId: "all" });
    expect(resAll).toHaveLength(1);
    expect(resAll[0].branchId).toBe("branch-A");
  });

  it("(2) 소속 지점 없는 상담원이 listAgentsWithStatus 호출 시 FORBIDDEN 차단", async () => {
    const caller = testAppRouter.createCaller({
      user: { openId: "agent-none", role: "agent", branchId: null },
    } as any);

    await expect(caller.attendance.listAgentsWithStatus({})).rejects.toThrow(/소속 지점이 없습니다/);
  });

  it("(2) setWorkStatus에 입력 branchId가 전달되어도 무시되고 본인 소속 지점이 없으면 FORBIDDEN", async () => {
    const noBranchCaller = testAppRouter.createCaller({
      user: { openId: "agent-no-b", role: "agent", branchId: null },
    } as any);
    await expect(noBranchCaller.attendance.setWorkStatus({ workStatus: "on_duty" } as any)).rejects.toThrow(/소속 지점/);

    const branchCaller = testAppRouter.createCaller({
      user: { openId: "agent-with-b", role: "agent", branchId: "branch-A" },
    } as any);
    const ok = await branchCaller.attendance.setWorkStatus({ workStatus: "on_duty" });
    expect(ok.success).toBe(true);
    expect(ok.record.branchId).toBe("branch-A");
  });

  it("(4) mergeDuplicateUsers: 상위/동급/타지점 대상 병합 시 FORBIDDEN 및 이메일 불일치 차단", async () => {
    mockUserDb.set("pres-a", { openId: "pres-a", role: "president", email: "pres@coway.kr", branchId: "branch-A" });
    mockUserDb.set("super-1", { openId: "super-1", role: "super_admin", email: "pres@coway.kr" });
    mockUserDb.set("pres-b", { openId: "pres-b", role: "president", email: "pres@coway.kr", branchId: "branch-B" });
    mockUserDb.set("agent-diff-email", { openId: "agent-diff-email", role: "agent", email: "diff@coway.kr", branchId: "branch-A" });
    mockUserDb.set("agent-b-branch", { openId: "agent-b-branch", role: "agent", email: "pres@coway.kr", branchId: "branch-B" });
    mockUserDb.set("agent-valid", { openId: "agent-valid", role: "agent", email: "pres@coway.kr", branchId: "branch-A" });

    const presCaller = testAppRouter.createCaller({
      user: { openId: "pres-a", role: "president", branchId: "branch-A" },
    } as any);

    // 1. super_admin 대상 -> FORBIDDEN
    await expect(presCaller.admin.mergeDuplicateUsers({ keepOpenId: "pres-a", dropOpenId: "super-1" }))
      .rejects.toThrow(/상위 등급/);

    // 2. 다른 president 대상 -> FORBIDDEN
    await expect(presCaller.admin.mergeDuplicateUsers({ keepOpenId: "pres-a", dropOpenId: "pres-b" }))
      .rejects.toThrow();

    // 3. 타 지점 agent 대상 -> FORBIDDEN
    await expect(presCaller.admin.mergeDuplicateUsers({ keepOpenId: "pres-a", dropOpenId: "agent-b-branch" }))
      .rejects.toThrow(/타 지점/);

    // 4. 이메일 불일치 -> BAD_REQUEST
    await expect(presCaller.admin.mergeDuplicateUsers({ keepOpenId: "pres-a", dropOpenId: "agent-diff-email" }))
      .rejects.toThrow(/이메일/);

    // 5. 동일 지점/이메일 하위 계정 -> 성공
    const ok = await presCaller.admin.mergeDuplicateUsers({ keepOpenId: "pres-a", dropOpenId: "agent-valid" });
    expect(ok.success).toBe(true);
  });

  it("(5) updateOrganizationUnit은 presidentProcedure이므로 manager/branch_manager 호출 차단", async () => {
    const bmCaller = testAppRouter.createCaller({
      user: { openId: "bm-1", role: "branch_manager", branchId: "branch-A" },
    } as any);

    await expect(bmCaller.adminOps.updateOrganizationUnit({ id: "org-1", name: "지점명 변경" }))
      .rejects.toThrow(/사장님\(대표\) 이상의 권한이 필요합니다/);
  });

  it("(6) 비밀 설정은 isSecret 생략 저장해도 서버 키 목록으로 비밀 판정되어 public()에 노출되지 않는다", async () => {
    const superCaller = testAppRouter.createCaller({
      user: { openId: "super-1", role: "super_admin" },
    } as any);

    // isServerSecretKey 판정 검증
    expect(isServerSecretKey("llm.gemini")).toBe(true);
    expect(isServerSecretKey("normal_key")).toBe(false);

    // isSecret 생략(0) 저장
    await superCaller.systemConfigs.save({ key: "llm.gemini", valueJson: "AIzaSySecretApiKey123" });

    // 익명 public() 조회
    const anonCaller = testAppRouter.createCaller({ user: null } as any);
    const publicList = await anonCaller.systemConfigs.public();
    const hasSecretKey = publicList.some((c: any) => c.key === "llm.gemini");
    expect(hasSecretKey).toBe(false);
  });
});
