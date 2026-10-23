import { describe, expect, it, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { appRouter } from "./routers.js";
import type { TrpcContext } from "./_core/context.js";
import type { User } from "./db.js";
import * as adminDb from "./db/admin.js";
import * as firebaseToken from "./firebaseToken.js";
import { ymdKst } from "../shared/kst.js";

vi.mock("./firebaseToken.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./firebaseToken.js")>();
  return { ...actual, verifyFirebaseIdToken: vi.fn() };
});

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({ doc: () => ({ get: async () => ({ exists: false }) }) })),
  },
}));

function makeContext(token: string): TrpcContext {
  return {
    user: null,
    req: { headers: { authorization: `Bearer ${token}` } } as unknown as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("PL-LV1: admin.setAssignPause 검증 (admin.assignPause.lv1.test.ts)", () => {
  const today = ymdKst(new Date());
  const nextWeek = ymdKst(new Date(Date.now() + 7 * 86400000));
  const pastDate = "2020-01-01";

  const presUser: User = { id: "u-pres", openId: "open-pres", email: "pres@coway.test", role: "president", branchId: "gangnam", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() };
  const mgrUser: User = { id: "u-mgr", openId: "open-mgr", email: "mgr@coway.test", role: "manager", branchId: "gangnam", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() };
  const targetAgent: User = { id: "u-agent", openId: "open-agent", email: "agent@coway.test", role: "agent", branchId: "gangnam", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() };

  const users: Record<string, User> = {
    "open-pres": presUser,
    "open-mgr": mgrUser,
    "open-agent": targetAgent,
  };

  let upsertSpy: any;
  let auditSpy: any;

  function callerAs(user: User) {
    vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({
      user_id: user.openId,
      email: user.email ?? undefined,
      auth_time: Math.floor(Date.now() / 1000),
    } as never);
    return appRouter.createCaller(makeContext(user.openId));
  }

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(adminDb, "getUserByOpenId").mockImplementation(async (openId: string) => users[openId]);
    upsertSpy = vi.spyOn(adminDb, "upsertUser").mockResolvedValue();
    auditSpy = vi.spyOn(adminDb, "createAuditLog").mockResolvedValue("audit-id" as any);
  });

  it("1. 정상 기간 저장: from과 until이 지정된 경우 정상 저장 및 감사로그 기록", async () => {
    const caller = callerAs(presUser);
    const res = await caller.admin.setAssignPause({ userId: "open-agent", from: today, until: nextWeek });
    expect(res.success).toBe(true);
    expect(res.assignPauseFrom).toBe(today);
    expect(res.assignPausedUntil).toBe(nextWeek);
    expect(upsertSpy).toHaveBeenCalledTimes(1);
    expect(upsertSpy).toHaveBeenCalledWith(expect.objectContaining({ openId: "open-agent", assignPauseFrom: today, assignPausedUntil: nextWeek }));
    expect(auditSpy).toHaveBeenCalledTimes(1);
    expect(auditSpy).toHaveBeenCalledWith(expect.objectContaining({ action: "user.set_assign_pause", entityId: "open-agent", afterJson: { assignPauseFrom: today, assignPausedUntil: nextWeek } }));
  });

  it("2. from 생략 시 오늘로 정규화", async () => {
    const caller = callerAs(presUser);
    const res = await caller.admin.setAssignPause({ userId: "open-agent", until: nextWeek });
    expect(res.success).toBe(true);
    expect(res.assignPauseFrom).toBe(today);
    expect(res.assignPausedUntil).toBe(nextWeek);
    expect(upsertSpy).toHaveBeenCalledWith(expect.objectContaining({ assignPauseFrom: today, assignPausedUntil: nextWeek }));
  });

  it("3. from null 지정 시 오늘로 정규화", async () => {
    const caller = callerAs(presUser);
    const res = await caller.admin.setAssignPause({ userId: "open-agent", from: null, until: nextWeek });
    expect(res.success).toBe(true);
    expect(res.assignPauseFrom).toBe(today);
    expect(res.assignPausedUntil).toBe(nextWeek);
    expect(upsertSpy).toHaveBeenCalledWith(expect.objectContaining({ assignPauseFrom: today, assignPausedUntil: nextWeek }));
  });

  it("4. 역전(from > until) 시 BAD_REQUEST 이고 upsert·감사 0회", async () => {
    const caller = callerAs(presUser);
    await expect(caller.admin.setAssignPause({ userId: "open-agent", from: nextWeek, until: today })).rejects.toThrow(TRPCError);
    expect(upsertSpy).not.toHaveBeenCalled();
    expect(auditSpy).not.toHaveBeenCalled();
  });

  it("5. 과거 날짜(until < 오늘) 시 BAD_REQUEST 이고 upsert·감사 0회", async () => {
    const caller = callerAs(presUser);
    await expect(caller.admin.setAssignPause({ userId: "open-agent", until: pastDate })).rejects.toThrow(TRPCError);
    expect(upsertSpy).not.toHaveBeenCalled();
    expect(auditSpy).not.toHaveBeenCalled();
  });

  it("6. 366일 초과 시 BAD_REQUEST 이고 upsert·감사 0회", async () => {
    const caller = callerAs(presUser);
    const overOneYear = ymdKst(new Date(Date.now() + 400 * 86400000));
    await expect(caller.admin.setAssignPause({ userId: "open-agent", from: today, until: overOneYear })).rejects.toThrow(TRPCError);
    expect(upsertSpy).not.toHaveBeenCalled();
    expect(auditSpy).not.toHaveBeenCalled();
  });

  it("7. 2027-02-30 (존재하지 않는 달력 날짜) 시 BAD_REQUEST 이고 upsert·감사 0회", async () => {
    const caller = callerAs(presUser);
    await expect(caller.admin.setAssignPause({ userId: "open-agent", until: "2027-02-30" })).rejects.toThrow(TRPCError);
    expect(upsertSpy).not.toHaveBeenCalled();
    expect(auditSpy).not.toHaveBeenCalled();
  });

  it("8. 해제 (until null) 시 둘 다 null 로 저장", async () => {
    const caller = callerAs(presUser);
    const res = await caller.admin.setAssignPause({ userId: "open-agent", until: null });
    expect(res.success).toBe(true);
    expect(res.assignPauseFrom).toBeNull();
    expect(res.assignPausedUntil).toBeNull();
    expect(upsertSpy).toHaveBeenCalledWith(expect.objectContaining({ openId: "open-agent", assignPauseFrom: null, assignPausedUntil: null }));
    expect(auditSpy).toHaveBeenCalledTimes(1);
  });

  it("9. 팀장(manager) 호출 시 FORBIDDEN 및 쓰기 0회", async () => {
    const caller = callerAs(mgrUser);
    await expect(caller.admin.setAssignPause({ userId: "open-agent", until: nextWeek })).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
    expect(upsertSpy).not.toHaveBeenCalled();
    expect(auditSpy).not.toHaveBeenCalled();
  });
});
