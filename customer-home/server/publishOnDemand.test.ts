import { describe, expect, it, vi, beforeEach } from "vitest";
import { runDuePublications } from "./_core/scheduledTick.js";
import {
  getScheduledPublicationByTaskUid,
  updateScheduledPublicationStatus,
  upsertSceneProductOrders,
  createAuditLog,
} from "./db.js";

const mockGet = vi.fn();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      where: vi.fn(() => ({
        get: mockGet,
      })),
    })),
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
  });

  it("(a) processes due publications in order and skips future ones", async () => {
    const now = new Date("2026-09-03T12:00:00Z");
    const docs = [
      {
        id: "doc-1",
        data: () => ({
          taskUid: "task-1",
          sceneId: "scene-1",
          productIds: ["p1"],
          publishAt: new Date("2026-09-03T10:00:00Z"),
          status: "scheduled",
          createdBy: "admin1",
        }),
      },
      {
        id: "doc-2",
        data: () => ({
          taskUid: "task-2",
          sceneId: "scene-2",
          productIds: ["p2"],
          publishAt: new Date("2026-09-03T11:00:00Z"),
          status: "scheduled",
          createdBy: "admin2",
        }),
      },
      {
        id: "doc-3",
        data: () => ({
          taskUid: "task-3",
          sceneId: "scene-3",
          productIds: ["p3"],
          publishAt: new Date("2026-09-03T13:00:00Z"),
          status: "scheduled",
          createdBy: "admin3",
        }),
      },
    ];

    mockGet.mockResolvedValue({ docs });
    vi.mocked(getScheduledPublicationByTaskUid).mockImplementation(async (uid) => {
      const found = docs.find((x) => x.data().taskUid === uid);
      return found ? (found.data() as any) : null;
    });

    const result = await runDuePublications(now);

    expect(result.processed).toEqual(["scene-1", "scene-2"]);
    expect(result.failed).toEqual([]);

    expect(updateScheduledPublicationStatus).toHaveBeenCalledWith("task-1", "running");
    expect(updateScheduledPublicationStatus).toHaveBeenCalledWith("task-1", "completed");
    expect(updateScheduledPublicationStatus).toHaveBeenCalledWith("task-2", "running");
    expect(updateScheduledPublicationStatus).toHaveBeenCalledWith("task-2", "completed");
    expect(updateScheduledPublicationStatus).not.toHaveBeenCalledWith("task-3", "running");
    expect(createAuditLog).toHaveBeenCalledTimes(2);
  });

  it("(b) prevents duplicate execution when concurrent triggers occur", async () => {
    const now = new Date("2026-09-03T12:00:00Z");
    const docs = [
      {
        id: "doc-dup",
        data: () => ({
          taskUid: "task-dup",
          sceneId: "scene-dup",
          productIds: ["p1"],
          publishAt: new Date("2026-09-03T10:00:00Z"),
          status: "scheduled",
          createdBy: "admin",
        }),
      },
    ];
    mockGet.mockResolvedValue({ docs });

    let callCount = 0;
    vi.mocked(getScheduledPublicationByTaskUid).mockImplementation(async () => {
      callCount++;
      if (callCount === 1) {
        return { status: "scheduled", sceneId: "scene-dup", productIds: ["p1"], createdBy: "admin" } as any;
      }
      return { status: "running", sceneId: "scene-dup", productIds: ["p1"], createdBy: "admin" } as any;
    });

    const res1 = await runDuePublications(now);
    expect(res1.processed).toEqual(["scene-dup"]);

    const res2 = await runDuePublications(now);
    expect(res2.processed).toEqual([]);
    expect(upsertSceneProductOrders).toHaveBeenCalledTimes(1);
  });

  it("(c) marks publication as failed and returns in failed list when execution errors", async () => {
    const now = new Date("2026-09-03T12:00:00Z");
    const docs = [
      {
        id: "doc-err",
        data: () => ({
          taskUid: "task-err",
          sceneId: "scene-err",
          productIds: ["p1"],
          publishAt: new Date("2026-09-03T10:00:00Z"),
          status: "scheduled",
          createdBy: "admin",
        }),
      },
    ];
    mockGet.mockResolvedValue({ docs });
    vi.mocked(getScheduledPublicationByTaskUid).mockResolvedValue({
      status: "scheduled",
      sceneId: "scene-err",
      productIds: ["p1"],
      createdBy: "admin",
    } as any);

    vi.mocked(upsertSceneProductOrders).mockRejectedValueOnce(
      new Error("Firestore database unavailable")
    );

    const result = await runDuePublications(now);

    expect(result.processed).toEqual([]);
    expect(result.failed).toEqual([
      { id: "task-err", message: "Firestore database unavailable" },
    ]);
    expect(updateScheduledPublicationStatus).toHaveBeenCalledWith("task-err", "failed");
  });
});
