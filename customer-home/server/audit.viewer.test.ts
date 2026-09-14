import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import type { User } from "./db";
import * as adminDb from "./db/admin";
import * as firebaseToken from "./firebaseToken";

vi.mock("./firebaseToken", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./firebaseToken")>();
  return { ...actual, verifyFirebaseIdToken: vi.fn() };
});

function makeContext(token: string): TrpcContext {
  return {
    user: null,
    req: { headers: { authorization: `Bearer ${token}` } } as unknown as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("WORM 감사로그 전용 뷰어 권한 및 필터링 테스트 (E1/R26)", () => {
  const presidentUser: User = {
    id: "user-pres",
    openId: "open-pres",
    email: "president@coway.test",
    name: "대표",
    role: "president",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  const managerUser: User = {
    id: "user-mgr",
    openId: "open-mgr",
    email: "manager@coway.test",
    name: "지점장",
    role: "manager",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  const agentUser: User = {
    id: "user-agent",
    openId: "open-agent",
    email: "agent@coway.test",
    name: "일반상담원",
    role: "agent",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("일반 상담원(agent)은 감사로그 조회가 차단되어야 한다", async () => {
    vi.spyOn(adminDb, "getUserByOpenId").mockResolvedValue(agentUser);
    vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({
      user_id: agentUser.openId,
      email: agentUser.email ?? undefined,
      auth_time: Math.floor(Date.now() / 1000),
    } as never);

    await expect(
      appRouter.createCaller(makeContext(agentUser.openId)).auditLogs.list({ limit: 50 })
    ).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
  });

  it("지점장(manager)은 감사로그 조회가 차단되어야 한다 (A2: 대표 전용 승격)", async () => {
    vi.spyOn(adminDb, "getUserByOpenId").mockResolvedValue(managerUser);
    vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({
      user_id: managerUser.openId,
      email: managerUser.email ?? undefined,
      auth_time: Math.floor(Date.now() / 1000),
    } as never);

    await expect(
      appRouter.createCaller(makeContext(managerUser.openId)).auditLogs.list({ limit: 50 })
    ).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
  });

  it("대표(president)는 감사로그를 정상 조회할 수 있어야 하며 필터가 전달되어야 한다", async () => {
    vi.spyOn(adminDb, "getUserByOpenId").mockResolvedValue(presidentUser);
    vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({
      user_id: presidentUser.openId,
      email: presidentUser.email ?? undefined,
      auth_time: Math.floor(Date.now() / 1000),
    } as never);

    const mockLogs = [
      {
        id: "log-1",
        actorId: "open-pres",
        action: "partner.approve",
        entityType: "consultation",
        entityId: "c-100",
        createdAt: new Date("2026-09-01T10:00:00Z"),
      },
    ];

    const listSpy = vi.spyOn(adminDb, "listAuditLogs").mockResolvedValue(mockLogs as any);

    const res = await appRouter.createCaller(makeContext(presidentUser.openId)).auditLogs.list({
      actorId: "open-pres",
      action: "partner.approve",
      entityType: "consultation",
      from: "2026-09-01T00:00:00.000Z",
      to: "2026-09-01T23:59:59.999Z",
      limit: 25,
    });

    expect(res).toHaveLength(1);
    expect(res[0].action).toBe("partner.approve");
    expect(listSpy).toHaveBeenCalledWith({
      actorId: "open-pres",
      action: "partner.approve",
      entityType: "consultation",
      from: new Date("2026-09-01T00:00:00.000Z"),
      to: new Date("2026-09-01T23:59:59.999Z"),
      limit: 25,
    });
  });
});
