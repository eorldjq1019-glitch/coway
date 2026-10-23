import { describe, it, expect, vi, beforeEach } from "vitest";

const mockUpdate = vi.fn().mockResolvedValue({});
const mockGet = vi.fn().mockResolvedValue({
  exists: true,
  id: "lead-mock",
  data: () => ({ id: "lead-mock", name: "홍길동" }),
});
const mockConsultationDoc = vi.fn((_id: string) => ({
  update: mockUpdate,
  get: mockGet,
}));
const mockAddEvent = vi.fn().mockResolvedValue({});

const createQueryMock = () => {
  const queryObj: any = {
    orderBy: vi.fn(),
    limit: vi.fn(),
    get: vi.fn().mockResolvedValue({ docs: [] }),
    where: vi.fn(),
  };
  queryObj.orderBy.mockReturnValue(queryObj);
  queryObj.limit.mockReturnValue(queryObj);
  queryObj.where.mockReturnValue(queryObj);
  return queryObj;
};

const mockCollection = vi.fn((name: string) => {
  if (name === "consultationEvents") {
    const q = createQueryMock();
    q.add = mockAddEvent;
    return q;
  }
  const q = createQueryMock();
  q.doc = vi.fn().mockReturnValue({ get: mockGet, update: mockUpdate });
  return q;
});

const mockGetUserByOpenId = vi.fn();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => mockCollection(name),
  },
}));

vi.mock("./db/collections.js", () => ({
  CONSULTATIONS: "consultationRequests",
  consultationDoc: (id: string) => mockConsultationDoc(id),
}));

vi.mock("./db/admin.users.js", () => ({
  getUserByOpenId: (id: string) => mockGetUserByOpenId(id),
}));

describe("PL-PLD1 Server updateOperationsLead assignee tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("1. 담당자 지정: assignedToUserId와 assigneeName을 함께 기록하고 assigneeId는 쓰지 않는다", async () => {
    mockGetUserByOpenId.mockResolvedValueOnce({
      id: "doc-1",
      openId: "agent-1",
      name: "김상담",
    });

    const { updateOperationsLead } = await import("./db/partnerLeads.js");
    await updateOperationsLead({ id: "lead-1", assignedToUserId: "agent-1" }, "actor-admin");

    expect(mockConsultationDoc).toHaveBeenCalledWith("lead-1");
    expect(mockUpdate).toHaveBeenCalledTimes(1);
    const updatePayload = mockUpdate.mock.calls[0][0];

    expect(updatePayload.assignedToUserId).toBe("agent-1");
    expect(updatePayload.assigneeName).toBe("김상담");
    expect(updatePayload.assigneeId).toBeUndefined();
    expect(updatePayload.updatedAt).toBeDefined();

    expect(mockAddEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        consultationId: "lead-1",
        actorUserId: "actor-admin",
        eventType: "lead_updated",
      })
    );
  });

  it("2. 담당자 해제 (빈 값 / null): assignedToUserId와 assigneeName 둘 다 null로 갱신", async () => {
    const { updateOperationsLead } = await import("./db/partnerLeads.js");
    await updateOperationsLead({ id: "lead-2", assignedToUserId: null }, "actor-admin");

    expect(mockUpdate).toHaveBeenCalledTimes(1);
    const updatePayload = mockUpdate.mock.calls[0][0];

    expect(updatePayload.assignedToUserId).toBeNull();
    expect(updatePayload.assigneeName).toBeNull();
    expect(updatePayload.assigneeId).toBeUndefined();
  });

  it("3. 빈 문자열 담당자 해제: 둘 다 null 처리", async () => {
    const { updateOperationsLead } = await import("./db/partnerLeads.js");
    await updateOperationsLead({ id: "lead-3", assignedToUserId: "" }, "actor-admin");

    expect(mockUpdate).toHaveBeenCalledTimes(1);
    const updatePayload = mockUpdate.mock.calls[0][0];

    expect(updatePayload.assignedToUserId).toBeNull();
    expect(updatePayload.assigneeName).toBeNull();
  });

  it("4. 없는 사용자 id: getUserByOpenId 결과가 없으면 openId를 fallback 이름으로 사용", async () => {
    mockGetUserByOpenId.mockResolvedValueOnce(undefined);

    const { updateOperationsLead } = await import("./db/partnerLeads.js");
    await updateOperationsLead({ id: "lead-4", assignedToUserId: "unknown-agent" }, "actor-admin");

    const updatePayload = mockUpdate.mock.calls[0][0];
    expect(updatePayload.assignedToUserId).toBe("unknown-agent");
    expect(updatePayload.assigneeName).toBe("unknown-agent");
  });

  it("5. 이름이 빈 사용자는 openId를 fallback 이름으로 사용", async () => {
    mockGetUserByOpenId.mockResolvedValueOnce({
      id: "doc-empty",
      openId: "agent-noname",
      name: "",
    });

    const { updateOperationsLead } = await import("./db/partnerLeads.js");
    await updateOperationsLead({ id: "lead-5", assignedToUserId: "agent-noname" }, "actor-admin");

    const updatePayload = mockUpdate.mock.calls[0][0];
    expect(updatePayload.assignedToUserId).toBe("agent-noname");
    expect(updatePayload.assigneeName).toBe("agent-noname");
  });

  it("6. 상태만 바꾸는 호출은 담당 필드를 건드리지 않음", async () => {
    const { updateOperationsLead } = await import("./db/partnerLeads.js");
    await updateOperationsLead({ id: "lead-6", status: "contacted" }, "actor-admin");

    expect(mockUpdate).toHaveBeenCalledTimes(1);
    const updatePayload = mockUpdate.mock.calls[0][0];
    expect(updatePayload.status).toBe("contacted");
    expect(updatePayload.assignedToUserId).toBeUndefined();
    expect(updatePayload.assigneeName).toBeUndefined();
    expect(updatePayload.assigneeId).toBeUndefined();
  });
});
