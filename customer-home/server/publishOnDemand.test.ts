import { describe, expect, it, vi, beforeEach } from "vitest";
import { runDuePublications } from "./_core/scheduledTick.js";
import {
  upsertSceneProductOrders,
  createAuditLog,
} from "./db.js";

const docStore = new Map<string, any>();
const txUpdateSpy = vi.fn();
let queryDocs: any[] = [];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      where: vi.fn((field: string, _op: string, val: any) => ({
        limit: vi.fn(() => ({
          get: async () => {
            const found = Array.from(docStore.entries()).find(([, d]) => d[field] === val);
            if (!found) return { empty: true, docs: [] };
            const [id] = found;
            return {
              empty: false,
              docs: [{
                id,
                ref: { id },
                data: () => docStore.get(id),
              }],
            };
          },
        })),
        get: async () => ({ docs: queryDocs }),
      })),
    })),
    runTransaction: async (cb: (tx: any) => Promise<any>) => {
      const tx = {
        get: async (ref: any) => ({
          exists: docStore.has(ref.id),
          data: () => docStore.get(ref.id),
        }),
        update: (ref: any, patch: any) => {
          const current = docStore.get(ref.id) || {};
          docStore.set(ref.id, { ...current, ...patch });
          txUpdateSpy(ref.id, patch);
        },
      };
      return cb(tx);
    },
  },
}));

vi.mock("./db.js", () => ({
  getScheduledPublicationByTaskUid: vi.fn(),
  updateScheduledPublicationStatus: vi.fn(),
  upsertSceneProductOrders: vi.fn(),
  createAuditLog: vi.fn(),
}));

describe("publishOnDemand - On-Demand Due Publications Engine", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    docStore.clear();
    queryDocs = [];
  });

  it("(a) processes due publications in order and skips future ones", async () => {
    const now = new Date("2026-09-03T12:00:00Z");
    const rawDocs = [
      {
        id: "doc-1",
        data: {
          taskUid: "task-1",
          sceneId: "scene-1",
          productIds: ["p1"],
          publishAt: new Date("2026-09-03T10:00:00Z"),
          status: "scheduled",
          createdBy: "admin1",
        },
      },
      {
        id: "doc-2",
        data: {
          taskUid: "task-2",
          sceneId: "scene-2",
          productIds: ["p2"],
          publishAt: new Date("2026-09-03T11:00:00Z"),
          status: "scheduled",
          createdBy: "admin2",
        },
      },
      {
        id: "doc-3",
        data: {
          taskUid: "task-3",
          sceneId: "scene-3",
          productIds: ["p3"],
          publishAt: new Date("2026-09-03T13:00:00Z"),
          status: "scheduled",
          createdBy: "admin3",
        },
      },
    ];

    for (const d of rawDocs) {
      docStore.set(d.id, { ...d.data });
    }
    queryDocs = rawDocs.map((d) => ({
      id: d.id,
      ref: { id: d.id },
      data: () => docStore.get(d.id),
    }));

    const result = await runDuePublications(now);

    expect(result.processed).toEqual(["scene-1", "scene-2"]);
    expect(result.failed).toEqual([]);

    expect(txUpdateSpy).toHaveBeenCalledWith("doc-1", expect.objectContaining({ status: "running", runToken: expect.any(String) }));
    expect(txUpdateSpy).toHaveBeenCalledWith("doc-1", expect.objectContaining({ status: "completed" }));
    expect(txUpdateSpy).toHaveBeenCalledWith("doc-2", expect.objectContaining({ status: "running", runToken: expect.any(String) }));
    expect(txUpdateSpy).toHaveBeenCalledWith("doc-2", expect.objectContaining({ status: "completed" }));
    expect(txUpdateSpy).not.toHaveBeenCalledWith("doc-3", expect.anything());
    expect(createAuditLog).toHaveBeenCalledTimes(2);
  });

  it("(b) prevents duplicate execution when concurrent triggers occur", async () => {
    const now = new Date("2026-09-03T12:00:00Z");
    const docData = {
      taskUid: "task-dup",
      sceneId: "scene-dup",
      productIds: ["p1"],
      publishAt: new Date("2026-09-03T10:00:00Z"),
      status: "scheduled",
      createdBy: "admin",
    };
    docStore.set("doc-dup", { ...docData });
    queryDocs = [{
      id: "doc-dup",
      ref: { id: "doc-dup" },
      data: () => docStore.get("doc-dup"),
    }];

    const res1 = await runDuePublications(now);
    expect(res1.processed).toEqual(["scene-dup"]);

    const res2 = await runDuePublications(now);
    expect(res2.processed).toEqual([]);
    expect(upsertSceneProductOrders).toHaveBeenCalledTimes(1);
  });

  it("(c) marks publication as failed and returns in failed list when execution errors", async () => {
    const now = new Date("2026-09-03T12:00:00Z");
    const docData = {
      taskUid: "task-err",
      sceneId: "scene-err",
      productIds: ["p1"],
      publishAt: new Date("2026-09-03T10:00:00Z"),
      status: "scheduled",
      createdBy: "admin",
    };
    docStore.set("doc-err", { ...docData });
    queryDocs = [{
      id: "doc-err",
      ref: { id: "doc-err" },
      data: () => docStore.get("doc-err"),
    }];

    vi.mocked(upsertSceneProductOrders).mockRejectedValueOnce(
      new Error("Firestore database unavailable")
    );

    const result = await runDuePublications(now);

    expect(result.processed).toEqual([]);
    expect(result.failed).toEqual([
      { id: "task-err", message: "Firestore database unavailable" },
    ]);
    expect(txUpdateSpy).toHaveBeenCalledWith("doc-err", expect.objectContaining({ status: "failed" }));
  });
});
