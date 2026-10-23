import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers.js";
import type { TrpcContext } from "./_core/context.js";
import type { User } from "./db.js";
import * as adminDb from "./db/admin.js";
import * as notifDb from "./db/admin.notifications.js";
import * as opNotesDb from "./db/operationNotes.js";
import * as firebaseToken from "./firebaseToken.js";
import { assertMergeAllowed } from "./_core/adminMergeGuard.js";

const mockUpdateUser = vi.fn().mockResolvedValue({});
vi.mock("firebase-admin/auth", () => ({
  getAuth: vi.fn(() => ({ updateUser: mockUpdateUser })),
}));

vi.mock("./firebaseToken.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./firebaseToken.js")>();
  return { ...actual, verifyFirebaseIdToken: vi.fn() };
});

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

describe("SEC2: staffAccountGuards.test.ts", () => {
  const presUser: User = { id: "u-p1", openId: "open-pres1", email: "p1@coway.test", role: "president", branchId: "gangnam", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() };
  const presUser2: User = { id: "u-p2", openId: "open-pres2", email: "p2@coway.test", role: "president", branchId: "gangnam", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() };
  const mgrUser: User = { id: "u-m1", openId: "open-mgr1", email: "m1@coway.test", role: "manager", branchId: "gangnam", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() };
  const agentGangnam: User = { id: "u-a1", openId: "open-agent1", email: "a1@coway.test", role: "agent", branchId: "gangnam", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() };
  const agentJongno: User = { id: "u-a2", openId: "open-agent2", email: "a2@coway.test", role: "agent", branchId: "jongno", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() };
  const devUser: User = { id: "u-dev", openId: "open-dev", email: "dev@coway.test", role: "developer" as any, branchId: "gangnam", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() };

  const users: Record<string, User> = {
    [presUser.openId]: presUser,
    [presUser2.openId]: presUser2,
    [mgrUser.openId]: mgrUser,
    [agentGangnam.openId]: agentGangnam,
    [agentJongno.openId]: agentJongno,
    [devUser.openId]: devUser,
  };

  function callerAs(user: User) {
    vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({ user_id: user.openId, email: user.email ?? undefined, auth_time: Math.floor(Date.now() / 1000) } as never);
    return appRouter.createCaller(makeContext(user.openId));
  }

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(adminDb, "getUserByOpenId").mockImplementation(async (openId: string) => users[openId]);
    vi.spyOn(adminDb, "purgeUser").mockResolvedValue();
    vi.spyOn(adminDb, "updateUserRole").mockResolvedValue();
    vi.spyOn(adminDb, "upsertUser").mockResolvedValue();
    vi.spyOn(adminDb, "bumpSessionVersion").mockResolvedValue(2);
    vi.spyOn(adminDb, "createAuditLog").mockResolvedValue();
    vi.spyOn(adminDb, "countUserActivity").mockResolvedValue(0);
    vi.spyOn(opNotesDb, "listOperationNotesByDay").mockResolvedValue({ items: [], nextCursor: null });
  });

  it("(a) 대표가 다른 대표 삭제 → 거부, 쓰기 0회", async () => {
    const caller = callerAs(presUser);
    await expect(caller.admin.purgeUser({ openId: presUser2.openId })).rejects.toThrow("자신과 동급이거나 상위 등급");
    expect(adminDb.purgeUser).toHaveBeenCalledTimes(0);
    expect(adminDb.upsertUser).toHaveBeenCalledTimes(0);
  });

  it("(b) 대표가 상담원 삭제 → 허용", async () => {
    const caller = callerAs(presUser);
    const res = await caller.admin.purgeUser({ openId: agentGangnam.openId });
    expect(res.success).toBe(true);
    expect(adminDb.purgeUser).toHaveBeenCalledWith(agentGangnam.openId, "hard_delete");
  });

  it("(c) 옛 'developer' 역할 대상 삭제 → 거부", async () => {
    const caller = callerAs(presUser);
    await expect(caller.admin.purgeUser({ openId: devUser.openId })).rejects.toThrow("개발자");
    expect(adminDb.purgeUser).toHaveBeenCalledTimes(0);
  });

  it("(d) 대표가 팀장을 revoked → 허용, sessionVersion 증가", async () => {
    const caller = callerAs(presUser);
    const res = await caller.admin.setUserRole({ openId: mgrUser.openId, role: "revoked" });
    expect(res).toEqual({ success: true });
    expect(adminDb.updateUserRole).toHaveBeenCalledWith(mgrUser.openId, "revoked");
    expect(adminDb.bumpSessionVersion).toHaveBeenCalledWith(mgrUser.openId);
  });

  it("(e) 대표가 다른 대표를 revoked → 거부, 쓰기 0회", async () => {
    const caller = callerAs(presUser);
    await expect(caller.admin.setUserRole({ openId: presUser2.openId, role: "revoked" })).rejects.toThrow();
    expect(adminDb.updateUserRole).toHaveBeenCalledTimes(0);
    expect(adminDb.bumpSessionVersion).toHaveBeenCalledTimes(0);
  });

  it("(f) 팀장이 다른 지점 상담원 이름 변경 → 거부. 같은 지점 상담원 → 허용. 대표 이름 → 거부", async () => {
    const caller = callerAs(mgrUser);
    await expect(caller.admin.updateUserName({ openId: agentJongno.openId, name: "새이름" })).rejects.toThrow("타 지점");
    expect(adminDb.upsertUser).toHaveBeenCalledTimes(0);

    const res = await caller.admin.updateUserName({ openId: agentGangnam.openId, name: "새이름" });
    expect(res.success).toBe(true);
    expect(adminDb.upsertUser).toHaveBeenCalledWith({ openId: agentGangnam.openId, name: "새이름" });

    await expect(caller.admin.updateUserName({ openId: presUser.openId, name: "새이름" })).rejects.toThrow("자신과 동급이거나 상위 등급");
  });

  it("(g) 대표가 다른 대표의 지점 변경 → 거부", async () => {
    const caller = callerAs(presUser);
    await expect(caller.admin.setUserBranch({ openId: presUser2.openId, branchId: "gangnam" })).rejects.toThrow("자신과 동급이거나 상위 등급");
    expect(adminDb.upsertUser).toHaveBeenCalledTimes(0);
  });

  it("(h) 팀장이 다른 지점 branch 메모 조회 → FORBIDDEN. 자기 지점 → 허용. 대표 → 다른 지점도 허용", async () => {
    const mgrCaller = callerAs(mgrUser);
    await expect(mgrCaller.adminOps.operationNotes({ entityType: "branch", entityId: "jongno" })).rejects.toThrow("타 지점");
    const sameRes = await mgrCaller.adminOps.operationNotes({ entityType: "branch", entityId: "gangnam" });
    expect(sameRes).toEqual({ items: [], nextCursor: null });

    const presCaller = callerAs(presUser);
    const otherRes = await presCaller.adminOps.operationNotes({ entityType: "branch", entityId: "jongno" });
    expect(otherRes).toEqual({ items: [], nextCursor: null });
  });

  it("(i) 지점 없는 대표의 병합 → 판정 통과", () => {
    const noBranchPres = { openId: "open-pres-nobranch", role: "president", branchId: null };
    const noBranchPresUser: User = { ...presUser, openId: "open-pres-nobranch" };
    expect(() => assertMergeAllowed(noBranchPres, noBranchPresUser, agentGangnam)).not.toThrow();
  });

  it("(j) 삭제 처리 시 auth().updateUser(uid, { disabled: true }) 1회 호출(목으로 확인)", async () => {
    const caller = callerAs(presUser);
    mockUpdateUser.mockClear();
    const res = await caller.admin.purgeUser({ openId: agentGangnam.openId });
    expect(res.success).toBe(true);
    expect(mockUpdateUser).toHaveBeenCalledTimes(1);
    expect(mockUpdateUser).toHaveBeenCalledWith(agentGangnam.openId, { disabled: true });
  });
});
