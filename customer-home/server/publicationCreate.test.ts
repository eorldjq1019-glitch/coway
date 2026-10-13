import { describe, it, expect, vi, beforeEach } from "vitest";

const mockCreate = vi.fn(async (..._a: any[]) => undefined);
const mockAudit = vi.fn(async (..._a: any[]) => undefined);
vi.mock("./db.js", async (orig) => ({
  ...(await orig<any>()),
  createScheduledPublication: (...a: any[]) => mockCreate(...a),
  createAuditLog: (...a: any[]) => mockAudit(...a),
}));

import { adminOpsRouter } from "./routers/adminOps.js";

const call = (input: any) =>
  adminOpsRouter.createCaller({ user: { openId: "pres-1", role: "president" } } as any).createScheduledPublication(input);
const future = () => new Date(Date.now() + 3600_000).toISOString();

describe("createScheduledPublication", () => {
  beforeEach(() => {
    mockCreate.mockClear();
    mockAudit.mockClear();
  });

  it("future time saves once and audits once", async () => {
    const r = await call({ sceneId: "living", productIds: ["a", "b"], publishAt: future() });
    expect(r.taskUid).toBeTruthy();
    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockCreate.mock.calls[0][0]).toMatchObject({ sceneId: "living", timezone: "Asia/Seoul", status: "scheduled", createdBy: "pres-1" });
    expect(mockAudit).toHaveBeenCalledTimes(1);
    expect(mockAudit.mock.calls[0][0].action).toBe("scene_publication.schedule");
  });

  it("past time is BAD_REQUEST and saves nothing", async () => {
    await expect(call({ sceneId: "living", productIds: ["a"], publishAt: new Date(Date.now() - 60_000).toISOString() })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("empty productIds is an input error", async () => {
    await expect(call({ sceneId: "living", productIds: [], publishAt: future() })).rejects.toBeTruthy();
    expect(mockCreate).not.toHaveBeenCalled();
  });
});
