import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers.js";
import type { TrpcContext } from "./_core/context.js";
import type { User } from "./db.js";
import * as crmDb from "./db/crm.js";

const leadDocData = {
  id: "lead-assigned-only-user",
  branchId: "gangnam",
  assignedToUserId: "ag-assignee-1",
  status: "new",
};

const mockQuery: any = {
  where: vi.fn().mockReturnThis(),
  limit: vi.fn().mockReturnThis(),
  orderBy: vi.fn().mockReturnThis(),
  get: vi.fn(async () => ({ docs: [], size: 0, empty: true })),
  doc: vi.fn((id: string) => ({
    id,
    get: vi.fn(async () => ({
      exists: true,
      id,
      data: () => leadDocData,
    })),
    collection: vi.fn(() => mockQuery),
  })),
};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => mockQuery),
    runTransaction: vi.fn(),
  },
}));

vi.mock("./db/adminQuotes.js", () => ({
  listAdminQuotes: vi.fn().mockResolvedValue([]),
  saveAdminQuote: vi.fn().mockResolvedValue({}),
}));

vi.mock("./db/timeline.js", () => ({
  getTimelineActivities: vi.fn().mockResolvedValue([]),
  addTimelineActivity: vi.fn().mockResolvedValue("act-1"),
  scheduleLeadCallback: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./db/portalMessages.js", () => ({
  listPortalMessages: vi.fn().mockResolvedValue([]),
  sendPortalMessage: vi.fn().mockResolvedValue({ id: "msg-1" }),
  markPortalMessagesAsRead: vi.fn().mockResolvedValue({ count: 0 }),
}));

vi.mock("./db/roleMenuPerms.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db/roleMenuPerms.js")>();
  const { defaultGrants } = await import("../shared/roleMenuPerms.js");
  return { ...actual, getRoleMenuGrants: async () => ({ grants: defaultGrants(), version: 0, degraded: false }) };
});


function callerFor(user: User) {
  return appRouter.createCaller({
    user,
    req: { headers: {}, ip: "127.0.0.1" } as any,
    res: {} as any,
  } as TrpcContext);
}

describe("branch.isolation.routers5 - assignedToUserId 배정자 격리 (3 라우터 × 2)", () => {
  const agAssignee = {
    id: "u-ag-assignee",
    openId: "ag-assignee-1",
    role: "agent",
    branchId: "gangnam",
  } as User;

  const agOther = {
    id: "u-ag-other",
    openId: "ag-other-2",
    role: "agent",
    branchId: "gangnam",
  } as User;

  const consultationId = "lead-assigned-only-user";

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(crmDb, "getConsultationRequestById").mockResolvedValue(leadDocData as any);
  });

  it("1-1. adminQuotes.list: assignedToUserId 타 상담원 조회 시 FORBIDDEN", async () => {
    await expect(
      callerFor(agOther).adminQuotes.list({ consultationId })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("1-2. adminQuotes.list: assignedToUserId 배정자 본인 조회 시 통과", async () => {
    const res = await callerFor(agAssignee).adminQuotes.list({ consultationId });
    expect(Array.isArray(res)).toBe(true);
  });

  it("2-1. leadTimeline.getTimeline: assignedToUserId 타 상담원 조회 시 FORBIDDEN", async () => {
    await expect(
      callerFor(agOther).leadTimeline.getTimeline({ consultationId })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("2-2. leadTimeline.getTimeline: assignedToUserId 배정자 본인 조회 시 통과", async () => {
    const res = await callerFor(agAssignee).leadTimeline.getTimeline({ consultationId });
    expect(Array.isArray(res)).toBe(true);
  });

  it("3-1. portalMessages.listByConsultationId: assignedToUserId 타 상담원 조회 시 FORBIDDEN", async () => {
    await expect(
      callerFor(agOther).portalMessages.listByConsultationId({ consultationId })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("3-2. portalMessages.listByConsultationId: assignedToUserId 배정자 본인 조회 시 통과", async () => {
    const res = await callerFor(agAssignee).portalMessages.listByConsultationId({ consultationId });
    expect(Array.isArray(res)).toBe(true);
  });
});
