import { describe, it, expect, vi, beforeEach } from "vitest";
import { homeLayoutRouter } from "./routers/homeLayout.js";
import { DEFAULT_HOME_LAYOUT, normalizeHomeLayout } from "../shared/homeLayout.js";
import * as publicRefresh from "./db/publicRefresh.js";
import { _resetMemoryPublicReadCache } from "./db/publicReadCache.js";

const mockStore = new Map<string, any>();

function cloneData<T>(val: T): T {
  if (val === undefined) return undefined as unknown as T;
  return JSON.parse(JSON.stringify(val));
}

class MockDocRef {
  constructor(public path: string, public id: string) {}
  async get() {
    if (mockStore.get("__THROW_ERROR__")) {
      throw new Error("FIRESTORE_DISRUPTION");
    }
    const data = mockStore.get(this.path);
    return {
      exists: data !== undefined,
      id: this.id,
      data: () => cloneData(data),
    };
  }
  async set(data: any, opts?: any) {
    const cur = opts?.merge ? mockStore.get(this.path) || {} : {};
    mockStore.set(this.path, { ...cur, ...cloneData(data) });
  }
}

class MockCollectionRef {
  constructor(public name: string) {}
  doc(id?: string) {
    const docId = id || `id_${Math.random().toString(36).slice(2, 10)}`;
    return new MockDocRef(`${this.name}/${docId}`, docId);
  }
  where() {
    return {
      orderBy: () => ({
        limit: () => ({
          get: async () => ({ docs: [] }),
        }),
      }),
    };
  }
}

let mockCheckIssues: any[] = [];
vi.mock("./db/homeLayoutCheck.js", () => ({
  checkHomeLayout: vi.fn(async () => ({ issues: mockCheckIssues })),
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    doc: (path: string) => {
      const id = path.split("/").pop() || "";
      return new MockDocRef(path, id);
    },
    collection: (name: string) => new MockCollectionRef(name),
    runTransaction: async (cb: any) => {
      const tx = {
        get: async (ref: any) => ref.get(),
        set: (ref: any, data: any, opts: any) => ref.set(data, opts),
        create: (ref: any, data: any) => ref.set(data),
        update: (ref: any, data: any) => ref.set(data, { merge: true }),
      };
      return await cb(tx);
    },
  },
}));

vi.mock("@upstash/redis", () => ({
  Redis: class {
    async get() { return null; }
    async set() { return "OK"; }
    async del() { return 1; }
    async sadd() { return 1; }
    async smembers() { return []; }
  },
}));

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => false,
  getSupabaseClient: () => ({}),
}));

describe("HED2c homeLayout.published 공개 읽기 및 캐시 갱신", () => {
  beforeEach(() => {
    mockStore.clear();
    _resetMemoryPublicReadCache();
    vi.clearAllMocks();
  });

  it("1. 게시본 없음 → DEFAULT 레이아웃 및 revisionId null 반환", async () => {
    const caller = homeLayoutRouter.createCaller({ user: null } as any);
    const res = await caller.published();
    expect(res).toBeDefined();
    expect(res.revisionId).toBeNull();
    expect(res.layout).toEqual(normalizeHomeLayout(DEFAULT_HOME_LAYOUT));
  });

  it("2. 게시본 있음 → 저장된 게시 레이아웃과 revisionId 반환", async () => {
    const customLayout = normalizeHomeLayout({
      sections: [
        { id: "hero", visible: true },
        { id: "best", visible: true },
        { id: "categoryShortcuts", visible: true },
      ],
    });
    mockStore.set("systemConfigs/homeLayout", { publishedRevisionId: "rev-pub-1" });
    mockStore.set("homeLayoutRevisions/rev-pub-1", {
      layout: customLayout,
      kind: "published",
    });

    const caller = homeLayoutRouter.createCaller({ user: null } as any);
    const res = await caller.published();
    expect(res.revisionId).toBe("rev-pub-1");
    expect(res.layout.sections[1].id).toBe("best");
  });

  it("3. Firestore 예외 발생 시 크래시 없이 DEFAULT 레이아웃 반환 (revisionId null)", async () => {
    mockStore.set("__THROW_ERROR__", true);
    const caller = homeLayoutRouter.createCaller({ user: null } as any);
    const res = await caller.published();
    expect(res.revisionId).toBeNull();
    expect(res.layout).toEqual(normalizeHomeLayout(DEFAULT_HOME_LAYOUT));
  });

  it("4. publish 성공 → refreshPublicKey('homeLayout') 1회, rollback 도 1회 호출", async () => {
    const refreshSpy = vi.spyOn(publicRefresh, "refreshPublicKey").mockResolvedValue({ ok: true });

    mockStore.set("systemConfigs/homeLayout", {
      draftRevisionId: "draft-1",
      publishedRevisionId: null,
    });
    mockStore.set("homeLayoutRevisions/draft-1", {
      layout: DEFAULT_HOME_LAYOUT,
      kind: "draft",
    });

    const presidentCaller = homeLayoutRouter.createCaller({
      user: { id: "p1", email: "pres@coway.test", role: "president" },
    } as any);

    const pubRes = await presidentCaller.publish({
      draftRevisionId: "draft-1",
      ignoreIssues: true,
    });
    expect(pubRes.publishedRevisionId).toBeTruthy();
    expect(refreshSpy).toHaveBeenCalledWith("homeLayout");
    expect(refreshSpy).toHaveBeenCalledTimes(1);

    refreshSpy.mockClear();

    const rollbackRes = await presidentCaller.rollback({
      revisionId: pubRes.publishedRevisionId,
      expectedPublishedRevisionId: pubRes.publishedRevisionId,
    });
    expect(rollbackRes.publishedRevisionId).toBeTruthy();
    expect(refreshSpy).toHaveBeenCalledWith("homeLayout");
    expect(refreshSpy).toHaveBeenCalledTimes(1);
  });

  it("5. refreshPublicKey 실패해도 publish 응답은 성공 유지", async () => {
    vi.spyOn(publicRefresh, "refreshPublicKey").mockRejectedValue(new Error("REDIS_TIMEOUT"));

    mockStore.set("systemConfigs/homeLayout", {
      draftRevisionId: "draft-fail-test",
      publishedRevisionId: null,
    });
    mockStore.set("homeLayoutRevisions/draft-fail-test", {
      layout: DEFAULT_HOME_LAYOUT,
      kind: "draft",
    });

    const presidentCaller = homeLayoutRouter.createCaller({
      user: { id: "p1", email: "pres@coway.test", role: "president" },
    } as any);

    const pubRes = await presidentCaller.publish({
      draftRevisionId: "draft-fail-test",
      ignoreIssues: true,
    });
    expect(pubRes.publishedRevisionId).toBeTruthy();
  });

  it("6. 비로그인(anonymous/null user) 상태로 published 프로시저 호출 가능", async () => {
    const unauthedCaller = homeLayoutRouter.createCaller({ user: null } as any);
    const res = await unauthedCaller.published();
    expect(res).toBeDefined();
    expect(res.layout).toBeDefined();
  });
});
