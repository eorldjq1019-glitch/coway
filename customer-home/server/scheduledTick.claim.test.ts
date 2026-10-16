import { describe, expect, it, vi, beforeEach } from "vitest";
import { runDuePublications } from "./_core/scheduledTick.js";
import { upsertSceneProductOrders, updateScheduledPublicationStatus } from "./db.js";

let txStatus = "scheduled";
let capturedRunToken = "";
const txUpdate = vi.fn((_targetRef: any, patch: any) => {
  if (patch?.runToken) capturedRunToken = patch.runToken;
});
const ref = { id: "ref" };
const doc = { id: "d1", data: () => ({ taskUid: "t1", sceneId: "living", productIds: ["a", "b"], publishAt: new Date("2026-01-01T00:00:00Z"), createdBy: "u" }) };

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      where: vi.fn(() => ({
        get: async () => ({ docs: [doc], empty: false }),
        limit: () => ({ get: async () => ({ empty: false, docs: [{ ref }] }) }),
      })),
    })),
    runTransaction: async (fn: (tx: any) => Promise<any>) =>
      fn({
        get: async () => ({ exists: true, data: () => ({ status: txStatus, runToken: capturedRunToken }) }),
        update: txUpdate,
      }),
  },
}));

vi.mock("./db.js", () => ({
  getScheduledPublicationByTaskUid: vi.fn(async () => ({ status: "running" })),
  updateScheduledPublicationStatus: vi.fn(),
  upsertSceneProductOrders: vi.fn(),
  createAuditLog: vi.fn(),
}));

describe("runDuePublications - transaction claim", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    txStatus = "scheduled";
    capturedRunToken = "";
  });

  it("executes once after claiming and does not stop at running", async () => {
    const r = await runDuePublications(new Date("2026-02-01T00:00:00Z"));
    expect(txUpdate).toHaveBeenCalledWith(ref, expect.objectContaining({ status: "running", runToken: expect.any(String) }));
    expect(upsertSceneProductOrders).toHaveBeenCalledTimes(1);
    expect(txUpdate).toHaveBeenCalledWith(ref, expect.objectContaining({ status: "completed" }));
    expect(r.processed).toEqual(["living"]);
  });

  it("skips when transaction sees non-scheduled status", async () => {
    txStatus = "running";
    const r = await runDuePublications(new Date("2026-02-01T00:00:00Z"));
    expect(upsertSceneProductOrders).not.toHaveBeenCalled();
    expect(r.processed).toEqual([]);
  });
});
