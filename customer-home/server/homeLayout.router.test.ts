import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { homeLayoutRouter } from "./routers/homeLayout.js";
import { DEFAULT_HOME_LAYOUT } from "../shared/homeLayout.js";

const mockStore = new Map<string, any>();
const docVersions = new Map<string, number>();

function cloneData<T>(val: T): T {
  if (val === undefined) return undefined as unknown as T;
  return JSON.parse(JSON.stringify(val));
}

class MockDocRef {
  constructor(public path: string, public id: string) {}
  async get() {
    const data = mockStore.get(this.path);
    return {
      exists: data !== undefined,
      id: this.id,
      data: () => cloneData(data),
    };
  }
}

class MockCollectionRef {
  constructor(public name: string) {}
  doc(id?: string) {
    const docId = id || `id_${Math.random().toString(36).slice(2, 10)}`;
    return new MockDocRef(`${this.name}/${docId}`, docId);
  }
  where(field: string, op: string, val: any) {
    return {
      orderBy: () => ({
        limit: (limitCount: number) => ({
          get: async () => {
            const docs: any[] = [];
            for (const [path, data] of mockStore.entries()) {
              if (path.startsWith(`${this.name}/`)) {
                const id = path.split("/")[1];
                if (op === "==" && data[field] === val) {
                  docs.push({ id, data: () => cloneData(data) });
                }
              }
            }
            return { docs: docs.slice(0, limitCount) };
          },
        }),
      }),
    };
  }
}

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      doc: (path: string) => {
        const id = path.split("/").pop() || "";
        return new MockDocRef(path, id);
      },
      collection: (name: string) => new MockCollectionRef(name),
      runTransaction: async (updateFunction: (tx: any) => Promise<any>) => {
        const stagedWrites = new Map<string, any>();
        const tx = {
          get: async (ref: MockDocRef) => {
            const data = stagedWrites.get(ref.path) ?? mockStore.get(ref.path);
            return {
              exists: data !== undefined,
              id: ref.id,
              data: () => cloneData(data),
            };
          },
          create: (ref: MockDocRef, data: any) => {
            if (mockStore.has(ref.path) || stagedWrites.has(ref.path)) {
              throw new Error(`ALREADY_EXISTS: ${ref.path}`);
            }
            stagedWrites.set(ref.path, cloneData(data));
          },
          set: (ref: MockDocRef, data: any, options?: { merge?: boolean }) => {
            if (options?.merge && (stagedWrites.has(ref.path) || mockStore.has(ref.path))) {
              const existing = stagedWrites.get(ref.path) ?? mockStore.get(ref.path) ?? {};
              stagedWrites.set(ref.path, { ...existing, ...cloneData(data) });
            } else {
              stagedWrites.set(ref.path, cloneData(data));
            }
          },
        };
        const result = await updateFunction(tx);
        for (const [path, data] of stagedWrites.entries()) {
          mockStore.set(path, data);
        }
        return result;
      },
    },
  };
});

let mockCheckIssues: any[] = [];
vi.mock("./db/homeLayoutCheck.js", () => ({
  checkHomeLayout: vi.fn(async () => ({ issues: mockCheckIssues })),
}));

describe("server/routers/homeLayout", () => {
  beforeEach(() => {
    mockStore.clear();
    docVersions.clear();
    mockCheckIssues = [];
    vi.clearAllMocks();
  });

  const presidentCtx: any = {
    user: { id: "p1", openId: "p1", role: "president", branchId: null, email: "pres@coway.test" },
  };
  const superAdminCtx: any = {
    user: { id: "sa1", openId: "sa1", role: "super_admin", branchId: null, email: "sa@coway.test" },
  };
  const hqManagerCtx: any = {
    user: { id: "m1", openId: "m1", role: "manager", branchId: null, email: "m1@coway.test" },
  };
  const branchManagerCtx: any = {
    user: { id: "bm1", openId: "bm1", role: "branch_manager", branchId: "b1", email: "bm1@coway.test" },
  };
  const branchScopedManagerCtx: any = {
    user: { id: "m2", openId: "m2", role: "manager", branchId: "b1", email: "m2@coway.test" },
  };
  const agentCtx: any = {
    user: { id: "ag1", openId: "ag1", role: "agent", branchId: "b1", email: "ag1@coway.test" },
  };

  it("1. 권한 표: 본사 담당자(대표·최고관리자·지점 없는 매니저)는 editorState/saveDraft/check 통과", async () => {
    for (const ctx of [presidentCtx, superAdminCtx, hqManagerCtx]) {
      const caller = homeLayoutRouter.createCaller(ctx);
      const state = await caller.editorState();
      expect(state).toHaveProperty("pointer");
      const checkRes = await caller.check({ layout: DEFAULT_HOME_LAYOUT });
      expect(checkRes.issues).toEqual([]);
      const draftRes = await caller.saveDraft({
        layout: DEFAULT_HOME_LAYOUT,
        baseRevisionId: state.pointer.draftRevisionId,
      });
      expect(draftRes).toHaveProperty("draftRevisionId");
    }
  });

  it("2. 권한 표: 지점장·지점 매니저·상담원은 hqEditor 절차에서 FORBIDDEN", async () => {
    for (const ctx of [branchManagerCtx, branchScopedManagerCtx, agentCtx]) {
      const caller = homeLayoutRouter.createCaller(ctx);
      await expect(caller.editorState()).rejects.toMatchObject({
        code: "FORBIDDEN",
        message: "본사 담당자만 홈을 편집할 수 있습니다.",
      });
      await expect(caller.saveDraft({ layout: DEFAULT_HOME_LAYOUT })).rejects.toMatchObject({
        code: "FORBIDDEN",
        message: "본사 담당자만 홈을 편집할 수 있습니다.",
      });
      await expect(caller.check({ layout: DEFAULT_HOME_LAYOUT })).rejects.toMatchObject({
        code: "FORBIDDEN",
        message: "본사 담당자만 홈을 편집할 수 있습니다.",
      });
    }
  });

  it("3. 매니저는 publish/rollback 호출 시 FORBIDDEN", async () => {
    const caller = homeLayoutRouter.createCaller(hqManagerCtx);
    await expect(caller.publish({ draftRevisionId: "rev1" })).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: "사장님(대표) 이상의 권한이 필요합니다.",
    });
    await expect(caller.rollback({ revisionId: "rev1" })).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: "사장님(대표) 이상의 권한이 필요합니다.",
    });
  });

  it("4. 점검 실패 게시 → PRECONDITION_FAILED 및 쓰기 0건", async () => {
    const mgrCaller = homeLayoutRouter.createCaller(hqManagerCtx);
    const { draftRevisionId } = await mgrCaller.saveDraft({ layout: DEFAULT_HOME_LAYOUT });

    mockCheckIssues = [
      { sectionId: "hero", code: "NO_VISIBLE_SECTION", message: "노출 중인 섹션이 없습니다." },
    ];

    const presCaller = homeLayoutRouter.createCaller(presidentCtx);
    await expect(presCaller.publish({ draftRevisionId })).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
    });

    const pointer = mockStore.get("systemConfigs/homeLayout");
    expect(pointer?.publishedRevisionId).toBeNull();
  });

  it("5. ignoreIssues: true로 게시 → 통과 및 감사 로그에 코드 기록", async () => {
    const mgrCaller = homeLayoutRouter.createCaller(hqManagerCtx);
    const { draftRevisionId } = await mgrCaller.saveDraft({ layout: DEFAULT_HOME_LAYOUT });

    mockCheckIssues = [
      { sectionId: "quickConsult", code: "QUICK_CONSULT_HIDDEN", message: "상담 숨김" },
    ];

    const presCaller = homeLayoutRouter.createCaller(presidentCtx);
    const pubRes = await presCaller.publish({ draftRevisionId, ignoreIssues: true });
    expect(pubRes).toHaveProperty("publishedRevisionId");

    const pointer = mockStore.get("systemConfigs/homeLayout");
    expect(pointer.publishedRevisionId).toBe(pubRes.publishedRevisionId);

    // auditLogs 확인
    const auditEntries = Array.from(mockStore.entries()).filter(([k]) => k.startsWith("auditLogs/"));
    expect(auditEntries.length).toBeGreaterThanOrEqual(1);
    const log = auditEntries[0][1];
    expect(log.action).toBe("home_layout.publish");
    expect(log.afterJson.ignoredIssueCodes).toContain("QUICK_CONSULT_HIDDEN");
  });

  it("6. 초안 충돌(baseRevisionId 불일치) → CONFLICT", async () => {
    const mgrCaller = homeLayoutRouter.createCaller(hqManagerCtx);
    await mgrCaller.saveDraft({ layout: DEFAULT_HOME_LAYOUT }); // creates first draft

    await expect(
      mgrCaller.saveDraft({ layout: DEFAULT_HOME_LAYOUT, baseRevisionId: "wrong-id" })
    ).rejects.toMatchObject({
      code: "CONFLICT",
      message: "DRAFT_CONFLICT",
    });
  });

  it("7. 게시 및 되돌리기 충돌(expectedPublishedRevisionId 불일치) → CONFLICT", async () => {
    const mgrCaller = homeLayoutRouter.createCaller(hqManagerCtx);
    const { draftRevisionId } = await mgrCaller.saveDraft({ layout: DEFAULT_HOME_LAYOUT });

    const presCaller = homeLayoutRouter.createCaller(presidentCtx);
    await expect(
      presCaller.publish({
        draftRevisionId,
        expectedPublishedRevisionId: "non-existent-pub-id",
      })
    ).rejects.toMatchObject({
      code: "CONFLICT",
      message: "PUBLISH_CONFLICT",
    });

    await expect(
      presCaller.rollback({
        revisionId: "some-rev",
        expectedPublishedRevisionId: "non-existent-pub-id",
      })
    ).rejects.toMatchObject({
      code: "CONFLICT",
      message: "PUBLISH_CONFLICT",
    });
  });

  it("8. 64KB 초과 페이로드 → BAD_REQUEST", async () => {
    const caller = homeLayoutRouter.createCaller(hqManagerCtx);
    const largeString = "x".repeat(65 * 1024);
    const oversizedLayout = { data: largeString };

    await expect(caller.saveDraft({ layout: oversizedLayout })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    await expect(caller.check({ layout: oversizedLayout })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });
});
