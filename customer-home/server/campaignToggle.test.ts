import { describe, it, expect, vi, beforeEach } from "vitest";

const updateMock = vi.fn(async (_data: any) => undefined);
const docMock = vi.fn((_id: string) => ({ update: updateMock }));
const collectionMock = vi.fn((_name: string) => ({ doc: docMock }));
const auditLogs: any[] = [];

vi.mock("./_core/firestore.js", () => ({ firestore: { collection: (n: string) => collectionMock(n) } }));
vi.mock("./db.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db.js")>();
  return { ...actual, createAuditLog: vi.fn(async (log: any) => { auditLogs.push(log); }) };
});

import { setCampaignEnabled } from "./db/partnerContent.js";
import { partnerAdminRouter } from "./routers/partnerAdmin.js";

describe("setCampaignEnabled (FX-CAMP2)", () => {
  beforeEach(() => {
    updateMock.mockClear();
    docMock.mockClear();
    collectionMock.mockClear();
    auditLogs.length = 0;
  });

  it("campaigns/c1 에 enabled false·updatedAt 을 update 한다", async () => {
    await setCampaignEnabled("c1", false);
    expect(collectionMock).toHaveBeenCalledWith("campaigns");
    expect(docMock).toHaveBeenCalledWith("c1");
    expect(updateMock).toHaveBeenCalledWith(expect.objectContaining({ enabled: false, updatedAt: expect.anything() }));
  });

  it("manager 역할이 성공하고 감사 로그 1회", async () => {
    const ctx: any = { user: { id: "m1", openId: "m-open", role: "manager", name: "팀장", email: "m@coway.test" } };
    const res = await partnerAdminRouter.createCaller(ctx).setCampaignEnabled({ id: "c1", enabled: false });
    expect(res).toEqual({ success: true });
    expect(updateMock).toHaveBeenCalledTimes(1);
    expect(auditLogs).toHaveLength(1);
    expect(auditLogs[0]).toMatchObject({ action: "partner_campaign.toggle", entityId: "c1", afterJson: { enabled: false } });
  });
});
