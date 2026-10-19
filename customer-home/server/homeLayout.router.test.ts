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
  const managerWithFlagCtx: any = {
    user: { id: "m1", openId: "m1", role: "manager", branchId: null, homeEditor: true, email: "m1@coway.test" },
  };
  const managerNoFlagBranchlessCtx: any = {
    user: { id: "m-noflag", openId: "m-noflag", role: "manager", branchId: null, email: "m2@coway.test" },
  };
  const managerStringFlagCtx: any = {
    user: { id: "m-str", openId: "m-str", role: "manager", branchId: null, homeEditor: "true", email: "m3@coway.test" },
  };
  const managerNumberFlagCtx: any = {
    user: { id: "m-num", openId: "m-num", role: "manager", branchId: null, homeEditor: 1, email: "m4@coway.test" },
  };
  const branchManagerCtx: any = {
    user: { id: "bm1", openId: "bm1", role: "branch_manager", branchId: "b1", email: "bm1@coway.test" },
  };
  const branchScopedManagerCtx: any = {
    user: { id: "m-br", openId: "m-br", role: "manager", branchId: "b1", email: "m-br@coway.test" },
  };
  const agentCtx: any = {
    user: { id: "ag1", openId: "ag1", role: "agent", branchId: "b1", email: "ag1@coway.test" },
  };

  it("1. 권한 표: 본사 담당자(대표·최고관리자·homeEditor: true 매니저)는 editorState/saveDraft/check 통과", async () => {
    for (const ctx of [presidentCtx, superAdminCtx, managerWithFlagCtx]) {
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

  it("2. 권한 표: 플래그 없는 매니저·문자열/숫자 플래그·지점장·상담원은 hqEditor 절차에서 FORBIDDEN", async () => {
    for (const ctx of [
      managerNoFlagBranchlessCtx,
      managerStringFlagCtx,
      managerNumberFlagCtx,
      branchManagerCtx,
      branchScopedManagerCtx,
      agentCtx,
    ]) {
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

  it("3. 매니저는 homeEditor: true여도 publish/rollback 호출 시 FORBIDDEN", async () => {
    const caller = homeLayoutRouter.createCaller(managerWithFlagCtx);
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
    const mgrCaller = homeLayoutRouter.createCaller(managerWithFlagCtx);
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
    const mgrCaller = homeLayoutRouter.createCaller(managerWithFlagCtx);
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
    const mgrCaller = homeLayoutRouter.createCaller(managerWithFlagCtx);
    await mgrCaller.saveDraft({ layout: DEFAULT_HOME_LAYOUT }); // creates first draft

    await expect(
      mgrCaller.saveDraft({ layout: DEFAULT_HOME_LAYOUT, baseRevisionId: "wrong-id" })
    ).rejects.toMatchObject({
      code: "CONFLICT",
      message: "DRAFT_CONFLICT",
    });
  });

  it("7. 게시 및 되돌리기 충돌(expectedPublishedRevisionId 불일치) → CONFLICT", async () => {
    const mgrCaller = homeLayoutRouter.createCaller(managerWithFlagCtx);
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
    const caller = homeLayoutRouter.createCaller(managerWithFlagCtx);
    const largeString = "x".repeat(65 * 1024);
    const oversizedLayout = { data: largeString };

    await expect(caller.saveDraft({ layout: oversizedLayout as any })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    await expect(caller.check({ layout: oversizedLayout as any })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });

  it("9. 한글 포함 페이로드: UTF-8 바이트 64KB 초과 시 BAD_REQUEST", async () => {
    const caller = homeLayoutRouter.createCaller(managerWithFlagCtx);
    const koreanStr = "한".repeat(25000);
    const oversizedKoreanLayout = {
      ...DEFAULT_HOME_LAYOUT,
      categoryShortcuts: [{ name: koreanStr, subCategories: [], fallbackQuery: "정수기" }],
    };
    await expect(caller.saveDraft({ layout: oversizedKoreanLayout as any })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });

  it("10. 입력 스키마 엄격 검증: 태그 문자(<, >) 포함 또는 스키마 위반 시 BAD_REQUEST", async () => {
    const caller = homeLayoutRouter.createCaller(managerWithFlagCtx);
    const xssLayout = {
      ...DEFAULT_HOME_LAYOUT,
      categoryShortcuts: [{ name: "<script>x</script>", subCategories: ["정수기"], fallbackQuery: "정수기" }],
    };
    await expect(caller.saveDraft({ layout: xssLayout as any })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });

    const tooManySectionsLayout = {
      ...DEFAULT_HOME_LAYOUT,
      sections: [...DEFAULT_HOME_LAYOUT.sections, { id: "hero", visible: true }],
    };
    await expect(caller.saveDraft({ layout: tooManySectionsLayout as any })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });

    const invalidRecLayout = {
      ...DEFAULT_HOME_LAYOUT,
      recommendProductIds: ["product#123!"],
    };
    await expect(caller.saveDraft({ layout: invalidRecLayout as any })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });

  it("11. 예상 밖 DB 오류 시 captureServerError 호출 및 내부 메시지 숨김", async () => {
    const monitoringMod = await import("./_core/monitoring.js");
    const spy = vi.spyOn(monitoringMod, "captureServerError").mockResolvedValue(undefined);

    const presCaller = homeLayoutRouter.createCaller(presidentCtx);
    const errSnap = vi.spyOn(MockDocRef.prototype, "get").mockRejectedValueOnce(new Error("RAW_FIRESTORE_INTERNAL_CRASH"));

    await expect(presCaller.publish({ draftRevisionId: "some-id" })).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
      message: "잠시 후 다시 시도해 주세요.",
    });

    expect(spy).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({ stage: "homeLayout.publish" })
    );

    errSnap.mockRestore();
    spy.mockRestore();
  });

  it("12. CHECK_UNAVAILABLE 이슈는 ignoreIssues: true로도 게시 차단", async () => {
    const mgrCaller = homeLayoutRouter.createCaller(managerWithFlagCtx);
    const { draftRevisionId } = await mgrCaller.saveDraft({ layout: DEFAULT_HOME_LAYOUT });

    mockCheckIssues = [
      { sectionId: "*", code: "CHECK_UNAVAILABLE", message: "데이터 조회 실패로 점검 불가" },
    ];

    const presCaller = homeLayoutRouter.createCaller(presidentCtx);
    await expect(
      presCaller.publish({ draftRevisionId, ignoreIssues: true })
    ).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
    });

    const pointer = mockStore.get("systemConfigs/homeLayout");
    expect(pointer?.publishedRevisionId).toBeNull();
  });
});
