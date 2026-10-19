import { describe, it, expect, vi, beforeEach } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import {
  saveDraft,
  publish,
  rollback,
  getPublishedLayout,
  getEditorState,
  summarizeLayoutDiff,
} from "./db/homeLayoutStore.js";
import { DEFAULT_HOME_LAYOUT, type HomeLayout } from "../shared/homeLayout.js";

// In-memory Firestore mock with strict transaction semantics (isolated staged writes, rollback on throw, conflict retry)
const mockStore = new Map<string, any>();
const docVersions = new Map<string, number>();
const mockWhereSpy = vi.fn();
const mockOrderBySpy = vi.fn();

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
    const docId = id || `rev_${Math.random().toString(36).slice(2, 10)}`;
    return new MockDocRef(`${this.name}/${docId}`, docId);
  }
  where(field: string, op: string, val: any) {
    mockWhereSpy(field, op, val);
    return {
      orderBy: (...args: any[]) => {
        mockOrderBySpy(...args);
        return {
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
              docs.sort((a, b) => {
                const tA = new Date(a.data().createdAt).getTime();
                const tB = new Date(b.data().createdAt).getTime();
                return tB - tA;
              });
              return { docs: docs.slice(0, limitCount) };
            },
          }),
        };
      },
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
        let attempts = 0;
        const maxAttempts = 5;
        while (attempts < maxAttempts) {
          attempts++;
          const stagedWrites = new Map<string, any>();
          const readVersions = new Map<string, number>();

          const tx = {
            get: async (ref: MockDocRef) => {
              const currentVer = docVersions.get(ref.path) ?? 0;
              readVersions.set(ref.path, currentVer);
              const data = mockStore.get(ref.path);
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
            update: (ref: MockDocRef, data: any) => {
              const existing = stagedWrites.get(ref.path) ?? mockStore.get(ref.path);
              if (!existing) throw new Error(`NOT_FOUND: ${ref.path}`);
              stagedWrites.set(ref.path, { ...existing, ...cloneData(data) });
            },
          };

          try {
            const result = await updateFunction(tx);
            // Check for concurrent modification during tx
            let conflict = false;
            for (const [path, expectedVer] of readVersions.entries()) {
              const actualVer = docVersions.get(path) ?? 0;
              if (actualVer !== expectedVer) {
                conflict = true;
                break;
              }
            }
            if (conflict) {
              // Retry on race
              continue;
            }
            // Commit staged writes atomically
            for (const [path, data] of stagedWrites.entries()) {
              mockStore.set(path, data);
              const v = (docVersions.get(path) ?? 0) + 1;
              docVersions.set(path, v);
            }
            return result;
          } catch (err) {
            // Throwing discards staged writes completely (write 0)
            throw err;
          }
        }
        throw new Error("TRANSACTION_MAX_ATTEMPTS_EXCEEDED");
      },
    },
  };
});

describe("homeLayoutStore", () => {
  beforeEach(() => {
    mockStore.clear();
    docVersions.clear();
    mockWhereSpy.mockClear();
    mockOrderBySpy.mockClear();
  });

  it("초안 저장 정상 및 포인터 갱신", async () => {
    const res = await saveDraft({
      layout: DEFAULT_HOME_LAYOUT,
      baseRevisionId: null,
      actor: { id: "admin-1", email: "admin@coway.kr" },
      note: "첫 초안",
    });

    expect(res.revisionId).toBeDefined();
    const rev = mockStore.get(`homeLayoutRevisions/${res.revisionId}`);
    expect(rev).toBeDefined();
    expect(rev.kind).toBe("draft");
    expect(rev.baseRevisionId).toBeNull();
    expect(rev.createdBy).toBe("admin-1");
    expect(rev.note).toBe("첫 초안");

    const pointer = mockStore.get("systemConfigs/homeLayout");
    expect(pointer).toBeDefined();
    expect(pointer.draftRevisionId).toBe(res.revisionId);
    expect(pointer.publishedRevisionId).toBeNull();
  });

  it("기준 판본 다르면 DRAFT_CONFLICT·쓰기 0", async () => {
    const initial = await saveDraft({
      layout: DEFAULT_HOME_LAYOUT,
      baseRevisionId: null,
      actor: "admin-1",
    });

    const storeSnapshotBefore = new Map(mockStore);

    await expect(
      saveDraft({
        layout: DEFAULT_HOME_LAYOUT,
        baseRevisionId: "mismatched-rev-id",
        actor: "admin-2",
      }),
    ).rejects.toThrow("DRAFT_CONFLICT");

    expect(mockStore.size).toBe(storeSnapshotBefore.size);
    for (const [k, v] of storeSnapshotBefore.entries()) {
      expect(mockStore.get(k)).toEqual(v);
    }
  });

  it("동시 초안 2건 중 1건만 성공하고 나머지는 DRAFT_CONFLICT", async () => {
    // Both attempt saveDraft with baseRevisionId: null simultaneously
    const p1 = saveDraft({
      layout: DEFAULT_HOME_LAYOUT,
      baseRevisionId: null,
      actor: "agent-A",
      note: "Draft A",
    });
    const p2 = saveDraft({
      layout: DEFAULT_HOME_LAYOUT,
      baseRevisionId: null,
      actor: "agent-B",
      note: "Draft B",
    });

    const results = await Promise.allSettled([p1, p2]);
    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled.length).toBe(1);
    expect(rejected.length).toBe(1);
    const reason = (rejected[0] as PromiseRejectedResult).reason;
    expect(reason.message).toContain("DRAFT_CONFLICT");
  });

  it("게시 정상·포인터·감사 문서 같은 tx·diff 내용", async () => {
    const draftRes = await saveDraft({
      layout: DEFAULT_HOME_LAYOUT,
      baseRevisionId: null,
      actor: { id: "admin-1", email: "admin@coway.kr" },
    });

    const pubRes = await publish({
      draftRevisionId: draftRes.revisionId,
      expectedPublishedRevisionId: null,
      actor: { id: "pres-1", email: "president@coway.kr" },
      ignoredIssueCodes: ["BANNER_EXPIRED"],
    });

    expect(pubRes.publishedRevisionId).toBeDefined();

    const pointer = mockStore.get("systemConfigs/homeLayout");
    expect(pointer.publishedRevisionId).toBe(pubRes.publishedRevisionId);
    expect(pointer.draftRevisionId).toBe(draftRes.revisionId);

    const pubDoc = mockStore.get(`homeLayoutRevisions/${pubRes.publishedRevisionId}`);
    expect(pubDoc.kind).toBe("published");
    expect(pubDoc.baseRevisionId).toBe(draftRes.revisionId);

    // Audit log check
    let foundAuditLog: any = null;
    for (const [k, v] of mockStore.entries()) {
      if (k.startsWith("auditLogs/")) {
        foundAuditLog = v;
        break;
      }
    }
    expect(foundAuditLog).toBeDefined();
    expect(foundAuditLog.action).toBe("home_layout.publish");
    expect(foundAuditLog.actorId).toBe("pres-1");
    expect(foundAuditLog.actorEmail).toBe("president@coway.kr");
    expect(foundAuditLog.entityId).toBe(pubRes.publishedRevisionId);
    expect(foundAuditLog.afterJson.ignoredIssueCodes).toEqual(["BANNER_EXPIRED"]);
    expect(foundAuditLog.afterJson.diff).toBeDefined();
    expect(foundAuditLog.afterJson.diff.orderChanged).toBe(true);
  });

  it("expectedPublishedRevisionId 불일치 시 PUBLISH_CONFLICT 및 쓰기 0", async () => {
    const draftRes = await saveDraft({
      layout: DEFAULT_HOME_LAYOUT,
      baseRevisionId: null,
      actor: "admin-1",
    });

    const storeBefore = new Map(mockStore);

    await expect(
      publish({
        draftRevisionId: draftRes.revisionId,
        expectedPublishedRevisionId: "stale-published-id",
        actor: "pres-1",
      }),
    ).rejects.toThrow("PUBLISH_CONFLICT");

    expect(mockStore.size).toBe(storeBefore.size);
    for (const [k, v] of storeBefore.entries()) {
      expect(mockStore.get(k)).toEqual(v);
    }
  });

  it("되돌리기로 과거 판본 재게시 및 포인터·감사 기록", async () => {
    const draft1 = await saveDraft({
      layout: DEFAULT_HOME_LAYOUT,
      baseRevisionId: null,
      actor: "admin-1",
    });
    const pub1 = await publish({
      draftRevisionId: draft1.revisionId,
      expectedPublishedRevisionId: null,
      actor: "pres-1",
    });

    const modifiedLayout: HomeLayout = {
      ...DEFAULT_HOME_LAYOUT,
      sections: DEFAULT_HOME_LAYOUT.sections.map((s) => (s.id === "video" ? { ...s, visible: false } : s)),
    };
    const draft2 = await saveDraft({
      layout: modifiedLayout,
      baseRevisionId: draft1.revisionId,
      actor: "admin-1",
    });
    const pub2 = await publish({
      draftRevisionId: draft2.revisionId,
      expectedPublishedRevisionId: pub1.publishedRevisionId,
      actor: "pres-1",
    });

    // Rollback to pub1
    const rollRes = await rollback({
      revisionId: pub1.publishedRevisionId,
      expectedPublishedRevisionId: pub2.publishedRevisionId,
      actor: { id: "pres-1", email: "president@coway.kr" },
    });

    expect(rollRes.publishedRevisionId).toBeDefined();
    expect(rollRes.publishedRevisionId).not.toBe(pub1.publishedRevisionId);

    const pointer = mockStore.get("systemConfigs/homeLayout");
    expect(pointer.publishedRevisionId).toBe(rollRes.publishedRevisionId);

    const rolledDoc = mockStore.get(`homeLayoutRevisions/${rollRes.publishedRevisionId}`);
    expect(rolledDoc.kind).toBe("published");
    expect(rolledDoc.baseRevisionId).toBe(pub1.publishedRevisionId);
    expect(rolledDoc.layout.sections.find((s: any) => s.id === "video")?.visible).toBe(true);

    // Check rollback audit log
    const auditLogs = Array.from(mockStore.entries())
      .filter(([k]) => k.startsWith("auditLogs/"))
      .map(([, v]) => v);
    const rollbackLog = auditLogs.find((l) => l.action === "home_layout.rollback");
    expect(rollbackLog).toBeDefined();
    expect(rollbackLog.afterJson.targetRevisionId).toBe(pub1.publishedRevisionId);
    expect(rollbackLog.afterJson.diff.visibilityChanges).toEqual([
      { id: "video", from: false, to: true },
    ]);
  });

  it("판본 문서는 update 경로 없음", async () => {
    const exports = await import("./db/homeLayoutStore.js");
    const exportNames = Object.keys(exports);
    const forbidden = exportNames.filter((name) => /updateRevision|deleteRevision|editRevision|removeRevision/i.test(name));
    expect(forbidden).toEqual([]);
  });

  it("normalize 거쳐 저장(모르는 섹션 제거 확인)", async () => {
    const rawWithUnknown = {
      version: 1,
      sections: [
        { id: "hero", visible: true },
        { id: "unknownSectionFoo", visible: true },
        { id: "best", visible: true },
      ],
      extraJunkField: "should_be_ignored",
    };

    const res = await saveDraft({
      layout: rawWithUnknown,
      baseRevisionId: null,
      actor: "admin-1",
    });

    const savedDoc = mockStore.get(`homeLayoutRevisions/${res.revisionId}`);
    expect(savedDoc).toBeDefined();
    const sectionIds = savedDoc.layout.sections.map((s: any) => s.id);
    expect(sectionIds).not.toContain("unknownSectionFoo");
    expect((savedDoc.layout as any).extraJunkField).toBeUndefined();
    expect(sectionIds).toContain("quickConsult");
  });

  it("getPublishedLayout 및 getEditorState 조회 기능", async () => {
    expect(await getPublishedLayout()).toBeNull();
    const emptyState = await getEditorState();
    expect(emptyState.published).toBeNull();
    expect(emptyState.draft).toBeNull();
    expect(emptyState.history).toEqual([]);

    const draft = await saveDraft({
      layout: DEFAULT_HOME_LAYOUT,
      baseRevisionId: null,
      actor: "admin-1",
    });
    const pub = await publish({
      draftRevisionId: draft.revisionId,
      expectedPublishedRevisionId: null,
      actor: "pres-1",
    });

    const currentPublished = await getPublishedLayout();
    expect(currentPublished).toBeDefined();
    expect(currentPublished?.version).toBe(1);

    const state = await getEditorState();
    expect(state.pointer.publishedRevisionId).toBe(pub.publishedRevisionId);
    expect(state.pointer.draftRevisionId).toBe(draft.revisionId);
    expect(state.published).toBeDefined();
    expect(state.draft).toBeDefined();
    expect(state.history.length).toBe(1);
    expect(state.history[0].id).toBe(pub.publishedRevisionId);
    expect(state.history[0].kind).toBe("publish");
  });

  it("게시 21번 시 history 20개 유지 및 최신순 정렬, 되돌리기 시 kind: rollback, getEditorState 컬렉션 쿼리 0", async () => {
    let lastDraftId: string | null = null;
    let lastPubId: string | null = null;

    for (let i = 1; i <= 21; i++) {
      const draft = await saveDraft({
        layout: DEFAULT_HOME_LAYOUT,
        baseRevisionId: lastDraftId,
        actor: `admin-${i}`,
        note: `초안 ${i}`,
      });
      lastDraftId = draft.revisionId;
      const pub = await publish({
        draftRevisionId: draft.revisionId,
        expectedPublishedRevisionId: lastPubId,
        actor: `pres-${i}`,
        note: `게시 ${i}`,
      });
      lastPubId = pub.publishedRevisionId;
    }

    mockWhereSpy.mockClear();
    mockOrderBySpy.mockClear();

    const state = await getEditorState();
    expect(mockWhereSpy).toHaveBeenCalledTimes(0);
    expect(mockOrderBySpy).toHaveBeenCalledTimes(0);

    expect(state.history.length).toBe(20);
    expect(state.history[0].id).toBe(lastPubId);
    expect(state.history[0].note).toBe("게시 21");
    expect(state.history[0].kind).toBe("publish");
    expect(state.history[0].createdBy).toBe("pres-21");
    expect(state.history[19].note).toBe("게시 2");

    const rollbackTargetId = state.history[5].id;
    const rollbackRes = await rollback({
      revisionId: rollbackTargetId,
      expectedPublishedRevisionId: lastPubId,
      actor: "pres-rollback",
      note: "되돌리기 테스트",
    });

    mockWhereSpy.mockClear();
    mockOrderBySpy.mockClear();

    const stateAfterRollback = await getEditorState();
    expect(mockWhereSpy).toHaveBeenCalledTimes(0);
    expect(mockOrderBySpy).toHaveBeenCalledTimes(0);

    expect(stateAfterRollback.history.length).toBe(20);
    expect(stateAfterRollback.history[0].id).toBe(rollbackRes.publishedRevisionId);
    expect(stateAfterRollback.history[0].kind).toBe("rollback");
    expect(stateAfterRollback.history[0].note).toBe("되돌리기 테스트");
    expect(stateAfterRollback.history[0].createdBy).toBe("pres-rollback");
    expect(stateAfterRollback.history[1].id).toBe(lastPubId);
  });
});
