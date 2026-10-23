import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import type { User } from "./db";
import * as adminDb from "./db/admin";
import * as catalogDb from "./db/catalog";
import * as firebaseToken from "./firebaseToken";

vi.mock("./firebaseToken", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./firebaseToken")>();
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

describe("카탈로그 동시성 및 낙관적 락 무결성 테스트 (A3)", () => {
  const managerUser: User = {
    id: "user-mgr",
    openId: "open-mgr",
    email: "mgr@coway.test",
    role: "president",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  function caller() {
    vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({
      user_id: managerUser.openId,
      email: managerUser.email ?? undefined,
      auth_time: Math.floor(Date.now() / 1000),
    } as never);
    return appRouter.createCaller(makeContext(managerUser.openId));
  }

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(adminDb, "getUserByOpenId").mockResolvedValue(managerUser);
    vi.spyOn(adminDb, "createAuditLog").mockResolvedValue();
  });

  describe("낙관적 락(Optimistic Lock) 버전 충돌 방어", () => {
    it("expectedVersion 불일치 시 409 CONFLICT 오류를 반환해야 한다", async () => {
      vi.spyOn(catalogDb, "upsertProductCatalogItem").mockRejectedValue(
        new Error("CONFLICT_VERSION_MISMATCH")
      );

      await expect(
        caller().products.upsert({
          id: "p-icon",
          expectedVersion: 1,
          sceneId: "living",
          name: "아이콘 정수기 2",
          category: "정수기",
          model: "CP-7211N",
          image: "https://example.com/p.jpg",
          specs: ["콤팩트", "초소형"],
          monthlyFee: 31900,
        })
      ).rejects.toThrow("다른 관리자가 먼저 제품 정보를 수정했습니다.");
    });

    it("expectedVersion 일치 시 버전을 증가시키며 정상 저장되어야 한다", async () => {
      vi.spyOn(catalogDb, "upsertProductCatalogItem").mockResolvedValue({ version: 2 });

      const res = await caller().products.upsert({
        id: "p-icon",
        expectedVersion: 1,
        sceneId: "living",
        name: "아이콘 정수기 2",
        category: "정수기",
        model: "CP-7211N",
        image: "https://example.com/p.jpg",
        specs: ["콤팩트", "초소형"],
        monthlyFee: 31900,
      });

      expect(res).toEqual({ success: true, version: 2 });
    });
  });

  describe("카탈로그 순서 변경(reorder) 원자적 트랜잭션", () => {
    it("products.reorder 호출 시 reorderProducts가 올바른 인자로 호출되어야 한다", async () => {
      const reorderSpy = vi.spyOn(catalogDb, "reorderProducts").mockResolvedValue();

      const items = [
        { id: "p-icon", sortOrder: 1 },
        { id: "p-noble", sortOrder: 2 },
        { id: "p-bidet", sortOrder: 3 },
      ];

      const res = await caller().products.reorder({ items });
      expect(res).toEqual({ success: true });
      expect(reorderSpy).toHaveBeenCalledWith(items);
    });

    it("일반 상담원(agent)은 순서 변경 권한이 차단되어야 한다", async () => {
      const agentUser: User = {
        ...managerUser,
        id: "user-agent",
        openId: "open-agent",
        role: "agent",
      };
      vi.spyOn(adminDb, "getUserByOpenId").mockResolvedValue(agentUser);
      vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({
        user_id: agentUser.openId,
        auth_time: Math.floor(Date.now() / 1000),
      } as never);

      await expect(
        appRouter.createCaller(makeContext(agentUser.openId)).products.reorder({
          items: [{ id: "p-1", sortOrder: 1 }],
        })
      ).rejects.toThrow("팀장 이상의 권한이 필요합니다.");
    });
  });
});
