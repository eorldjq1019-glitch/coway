import { describe, it, expect, beforeEach, vi } from "vitest";

const { mockAuditLogs, routerStore } = vi.hoisted(() => ({
  mockAuditLogs: [] as any[],
  routerStore: {
    consultationRequests: {} as Record<string, any>,
    rewardContractNos: {} as Record<string, any>,
  },
}));

vi.mock("./db.js", async (importOriginal) => {
  const actual = await importOriginal<Record<string, any>>();
  return {
    ...actual,
    createAuditLog: vi.fn(async (data: any) => {
      mockAuditLogs.push(data);
    }),
  };
});

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (col: string) => ({
      doc: (id: string) => ({
        _path: `${col}/${id}`,
        get: async () => {
          const exists = Boolean(routerStore[col as keyof typeof routerStore]?.[id]);
          return {
            exists,
            id,
            data: () => routerStore[col as keyof typeof routerStore]?.[id],
          };
        },
      }),
      where: (_field: string, _op: string, _val: any) => ({
        limit: (_n: number) => ({
          get: async () => {
            const docs = Object.entries(routerStore.consultationRequests)
              .filter(([_, d]) => d.rewardStatus === "requested")
              .map(([id, d]) => ({
                id,
                data: () => d,
              }));
            return { docs };
          },
        }),
      }),
    }),
    runTransaction: async (cb: (tx: any) => Promise<any>) => {
      let written = false;
      const tx = {
        get: async (docRef: any) => {
          if (written) throw new Error("StrictTxViolation: read after write");
          const [col, id] = docRef._path.split("/");
          const exists = Boolean(routerStore[col as keyof typeof routerStore]?.[id]);
          return {
            exists,
            id,
            data: () => routerStore[col as keyof typeof routerStore]?.[id],
          };
        },
        set: (docRef: any, data: any) => {
          written = true;
          const [col, id] = docRef._path.split("/");
          routerStore[col as keyof typeof routerStore] = routerStore[col as keyof typeof routerStore] || {};
          routerStore[col as keyof typeof routerStore][id] = data;
        },
        update: (docRef: any, data: any) => {
          written = true;
          const [col, id] = docRef._path.split("/");
          routerStore[col as keyof typeof routerStore] = routerStore[col as keyof typeof routerStore] || {};
          routerStore[col as keyof typeof routerStore][id] = {
            ...routerStore[col as keyof typeof routerStore][id],
            ...data,
          };
        },
      };
      return cb(tx);
    },
  },
}));

vi.mock("./leadAccessHelpers.js", async (importOriginal) => {
  const actual = await importOriginal<Record<string, any>>();
  return {
    ...actual,
    assertLeadAccessById: vi.fn(async (id: string, actor: any) => {
      const lead = routerStore.consultationRequests[id];
      if (!lead) {
        throw new Error("상담 정보를 찾을 수 없습니다.");
      }
      return lead;
    }),
    resolveBranchScope: vi.fn((actor: any) => {
      const role = actor?.role || "";
      if (role === "president" || role === "super_admin") {
        return { kind: "all" };
      }
      return { kind: "only", branchId: actor?.branchId || "gangnam" };
    }),
  };
});

describe("rewardRouter", () => {
  beforeEach(() => {
    mockAuditLogs.length = 0;
    routerStore.consultationRequests = {};
    routerStore.rewardContractNos = {};
  });

  it("agent 가 approve 호출 → FORBIDDEN", async () => {
    const { rewardRouter } = await import("./routers/rewardRouter.js");
    const agentCaller = rewardRouter.createCaller({
      user: { id: "a1", openId: "a1", role: "agent", email: "agent@coway.test" },
    } as any);

    await expect(agentCaller.approve({ consultationId: "lead1", track: "referral" })).rejects.toThrow();
  });

  it("listPending 이 지점 관리자에게 자기 지점만 반환하며 응답에 전화·원문 계약번호가 없음(문자열 검색)", async () => {
    routerStore.consultationRequests = {
      lead1: {
        customerName: "홍길동",
        phone: "010-1234-5678",
        branchId: "gangnam",
        rewardStatus: "requested",
        rewardTrack: "contract",
        rewardContractNo: "AB123456",
        rewardContractDate: "2026-10-01",
        rewardRequestedBy: "agent-1",
        rewardRequestedAt: "2026-10-01T10:00:00.000Z",
        leadStage: "installed",
      },
      lead2: {
        customerName: "이순신",
        phone: "010-9999-8888",
        branchId: "jongno",
        rewardStatus: "requested",
        rewardTrack: "contract",
        rewardContractNo: "XY987654",
        rewardContractDate: "2026-10-02",
        rewardRequestedBy: "agent-2",
        rewardRequestedAt: "2026-10-02T10:00:00.000Z",
        leadStage: "installed",
      },
    };

    const { rewardRouter } = await import("./routers/rewardRouter.js");
    const managerCaller = rewardRouter.createCaller({
      user: { id: "m1", openId: "m1", role: "branch_manager", branchId: "gangnam" },
    } as any);

    const pending = await managerCaller.listPending();
    expect(pending).toHaveLength(1);
    expect(pending[0].consultationId).toBe("lead1");
    expect(pending[0].contractNoLast4).toBe("3456");

    const json = JSON.stringify(pending);
    expect(json).not.toContain("010-1234-5678");
    expect(json).not.toContain("01012345678");
    expect(json).not.toContain("AB123456");
    expect(json).not.toContain("XY987654");
  });

  it("request 성공 시 createAuditLog 1회 action 'reward.request'", async () => {
    routerStore.consultationRequests = {
      lead1: {
        customerName: "홍길동",
        branchId: "gangnam",
        leadStage: "installed",
        referralCode: "REF123",
      },
    };

    const { rewardRouter } = await import("./routers/rewardRouter.js");
    const agentCaller = rewardRouter.createCaller({
      user: { id: "a1", openId: "a1", role: "agent", email: "agent@coway.test" },
    } as any);

    const res = await agentCaller.request({
      consultationId: "lead1",
      contractNo: "AB-123456",
      contractDate: "2026-10-01",
    });

    expect(res.rewardStatus).toBe("requested");

    const audit = mockAuditLogs.find((l) => l.action === "reward.request");
    expect(audit).toBeDefined();
    expect(audit.entityId).toBe("lead1");
    expect(audit.entityType).toBe("consultation");
    expect(audit.afterJson.contractNoLast4).toBe("3456");
    expect(audit.afterJson.rewardStatus).toBe("requested");
    expect(audit.afterJson.contractDate).toBe("2026-10-01");
  });
});
